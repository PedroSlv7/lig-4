import { getSupabase } from "@/lib/supabase/client";
import { INTERVALO_CONSULTA_MS, observarRede } from "@/lib/tempoReal";
import type { Jogador, Partida, Sala } from "@/types/multiplayer";

let contadorCanalJogadores = 0;

export const TAMANHO_CODIGO = 6;
export const TAMANHO_MAXIMO_APELIDO = 20;

// Sem I, O, 0 e 1, que se confundem ao ler ou digitar o código.
const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TENTATIVAS_CODIGO = 5;
const ERRO_VALOR_DUPLICADO = "23505";

export interface SalaCriada {
  sala: Sala;
  jogador: Jogador;
  partida: Partida;
}

function lancarErro(contexto: string, erro: { message: string }): never {
  throw new Error(`${contexto}: ${erro.message}`);
}

export function gerarCodigo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TAMANHO_CODIGO));
  return Array.from(
    bytes,
    (byte) => ALFABETO_CODIGO[byte % ALFABETO_CODIGO.length],
  ).join("");
}

// Cria a sala (aguardando), o jogador 1 (vermelho), a partida com o
// tabuleiro inicial e a pontuação zerada do criador.
export async function criarSala(apelido: string): Promise<SalaCriada> {
  const nickname = apelido.trim();
  if (nickname.length < 1 || nickname.length > TAMANHO_MAXIMO_APELIDO) {
    throw new Error(
      `Informe um apelido de 1 a ${TAMANHO_MAXIMO_APELIDO} caracteres.`,
    );
  }

  const supabase = getSupabase();

  let sala: Sala | null = null;
  for (let tentativa = 0; tentativa < TENTATIVAS_CODIGO && !sala; tentativa++) {
    const { data, error } = await supabase
      .from("rooms")
      .insert({ code: gerarCodigo() })
      .select()
      .single();

    if (!error) {
      sala = data as Sala;
    } else if (error.code !== ERRO_VALOR_DUPLICADO) {
      lancarErro("Não foi possível criar a sala", error);
    }
  }
  if (!sala) {
    throw new Error("Não foi possível gerar um código único. Tente novamente.");
  }

  const { data: jogador, error: erroJogador } = await supabase
    .from("players")
    .insert({ room_id: sala.id, slot: 1, nickname })
    .select()
    .single();
  if (erroJogador) lancarErro("Não foi possível criar o jogador", erroJogador);

  const { data: partida, error: erroPartida } = await supabase
    .from("games")
    .insert({ room_id: sala.id })
    .select()
    .single();
  if (erroPartida) lancarErro("Não foi possível criar a partida", erroPartida);

  const { error: erroPontuacao } = await supabase
    .from("scores")
    .insert({ player_id: (jogador as Jogador).id, room_id: sala.id });
  if (erroPontuacao) lancarErro("Não foi possível criar o placar", erroPontuacao);

  return {
    sala,
    jogador: jogador as Jogador,
    partida: partida as Partida,
  };
}

export async function buscarSalaPorCodigo(codigo: string): Promise<Sala | null> {
  const { data, error } = await getSupabase()
    .from("rooms")
    .select()
    .eq("code", codigo.toUpperCase())
    .maybeSingle();
  if (error) lancarErro("Não foi possível buscar a sala", error);
  return data as Sala | null;
}

export async function buscarSalaPorId(id: string): Promise<Sala | null> {
  const { data, error } = await getSupabase()
    .from("rooms")
    .select()
    .eq("id", id)
    .maybeSingle();
  if (error) lancarErro("Não foi possível buscar a sala", error);
  return data as Sala | null;
}

export async function buscarJogadores(salaId: string): Promise<Jogador[]> {
  const { data, error } = await getSupabase()
    .from("players")
    .select()
    .eq("room_id", salaId)
    .order("slot");
  if (error) lancarErro("Não foi possível buscar os jogadores", error);
  return (data ?? []) as Jogador[];
}

// Avisa sempre que alguém entra na sala. Devolve a função que cancela a
// assinatura. Ao conectar (e ao voltar a rede/aba), recarrega a lista para não
// perder quem entrou entre a primeira leitura e a assinatura.
export function observarJogadores(
  salaId: string,
  aoMudar: (jogadores: Jogador[]) => void,
): () => void {
  const supabase = getSupabase();
  let ativo = true;
  let conectado = false;

  const recarregar = () => {
    buscarJogadores(salaId)
      .then((lista) => {
        if (ativo) aoMudar(lista);
      })
      .catch(() => {
        // Falha pontual de rede: a próxima mudança recarrega a lista.
      });
  };

  const canal = supabase
    .channel(`jogadores-${salaId}-${++contadorCanalJogadores}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "players",
        filter: `room_id=eq.${salaId}`,
      },
      recarregar,
    )
    .subscribe((status) => {
      if (!ativo) return;
      if (status === "SUBSCRIBED") {
        conectado = true;
        recarregar();
      } else {
        conectado = false;
      }
    });

  const pararDeObservarRede = observarRede({
    aoVoltar: () => {
      if (ativo) recarregar();
    },
    aoPerder: () => {
      conectado = false;
    },
  });

  const consulta = setInterval(() => {
    if (!conectado) recarregar();
  }, INTERVALO_CONSULTA_MS);

  return () => {
    ativo = false;
    clearInterval(consulta);
    pararDeObservarRede();
    void supabase.removeChannel(canal);
  };
}

const MENSAGEM_SALA_COMPLETA = "Esta sala já está completa.";

// Erro esperado na entrada (código inválido, sala inexistente ou completa).
// A mensagem já é própria para mostrar ao usuário.
export class ErroEntradaSala extends Error {}

export interface SalaEntrada {
  sala: Sala;
  jogador: Jogador;
}

// Registra o segundo jogador (slot 2, peças azuis). Se este navegador já é
// jogador da sala (jogadorSalvoId), devolve esse jogador sem criar outro.
export async function entrarNaSala(
  codigoDigitado: string,
  apelido: string,
  jogadorSalvoId: string | null,
): Promise<SalaEntrada> {
  const codigo = codigoDigitado.trim().toUpperCase();
  if (codigo.length !== TAMANHO_CODIGO) {
    throw new ErroEntradaSala(`O código tem ${TAMANHO_CODIGO} caracteres.`);
  }

  const sala = await buscarSalaPorCodigo(codigo);
  if (!sala) {
    throw new ErroEntradaSala(`Sala ${codigo} não encontrada. Confira o código.`);
  }

  const jogadores = await buscarJogadores(sala.id);

  const existente = jogadores.find((j) => j.id === jogadorSalvoId);
  if (existente) return { sala, jogador: existente };

  const nickname = apelido.trim();
  if (nickname.length < 1 || nickname.length > TAMANHO_MAXIMO_APELIDO) {
    throw new ErroEntradaSala(
      `Informe um apelido de 1 a ${TAMANHO_MAXIMO_APELIDO} caracteres.`,
    );
  }

  if (sala.status !== "waiting" || jogadores.some((j) => j.slot === 2)) {
    throw new ErroEntradaSala(MENSAGEM_SALA_COMPLETA);
  }

  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("players")
    .insert({ room_id: sala.id, slot: 2, nickname })
    .select()
    .single();
  if (error) {
    // Outro jogador ocupou o slot 2 entre a leitura e a inserção.
    if (error.code === ERRO_VALOR_DUPLICADO) {
      throw new ErroEntradaSala(MENSAGEM_SALA_COMPLETA);
    }
    lancarErro("Não foi possível entrar na sala", error);
  }
  const jogador = data as Jogador;

  const { error: erroPontuacao } = await supabase
    .from("scores")
    .insert({ player_id: jogador.id, room_id: sala.id });
  if (erroPontuacao) lancarErro("Não foi possível criar o placar", erroPontuacao);

  // Com os dois jogadores, a sala passa a "playing". O jogador já entrou, então
  // uma falha aqui não impede a entrada.
  await supabase
    .from("rooms")
    .update({ status: "playing" })
    .eq("id", sala.id)
    .eq("status", "waiting");

  return { sala: { ...sala, status: "playing" }, jogador };
}
