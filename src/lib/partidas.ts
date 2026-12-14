import type { Vitoria } from "@/game/vitoria";
import { escolherPartidaMaisRecente } from "@/lib/ordenacao";
import { getSupabase } from "@/lib/supabase/client";
import { INTERVALO_CONSULTA_MS, observarRede } from "@/lib/tempoReal";
import type { EstadoConexao } from "@/types/conexao";
import type { Partida, SlotJogador, Tabuleiro } from "@/types/multiplayer";

let contadorCanalPartida = 0;

export { escolherPartidaMaisRecente };

function lancarErro(contexto: string, erro: { message: string }): never {
  throw new Error(`${contexto}: ${erro.message}`);
}

// Partida mais recente da sala (uma sala pode ter várias, por causa da revanche).
export async function buscarPartidaDaSala(
  salaId: string,
): Promise<Partida | null> {
  const { data, error } = await getSupabase()
    .from("games")
    .select()
    .eq("room_id", salaId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) lancarErro("Não foi possível buscar a partida", error);
  return data as Partida | null;
}

// Grava a jogada e passa a vez. Se o tabuleiro ficou cheio sem vencedor
// (empate), grava status "draw" e winner_slot nulo. Se a jogada completou quatro em linha
// (vitoria), grava também status "won" e o vencedor (winner_slot), na mesma
// atualização: o banco exige os dois juntos. O UPDATE só vale se a partida
// ainda estiver como o cliente a leu (move_count, current_turn e status). Se
// outra jogada chegou antes, nenhuma linha é alterada e a função devolve null.
export async function registrarJogada(
  partida: Partida,
  tabuleiro: Tabuleiro,
  proximaVez: SlotJogador,
  vitoria: Vitoria | null = null,
  empate = false,
): Promise<Partida | null> {
  const { data, error } = await getSupabase()
    .from("games")
    .update({
      board: tabuleiro,
      current_turn: proximaVez,
      move_count: partida.move_count + 1,
      status: vitoria ? "won" : empate ? "draw" : "in_progress",
      winner_slot: vitoria ? vitoria.vencedor : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", partida.id)
    .eq("move_count", partida.move_count)
    .eq("current_turn", partida.current_turn)
    .eq("status", "in_progress")
    .select()
    .maybeSingle();
  if (error) lancarErro("Não foi possível registrar a jogada", error);
  return data as Partida | null;
}

// Avisa a cada mudança da partida da sala e o estado da conexão. Devolve a
// função que cancela tudo. O cliente do Supabase reconecta e reassina o canal
// sozinho; para não perder jogadas feitas durante a queda, a partida é
// recarregada ao (re)conectar, quando a rede volta, quando a aba volta a ficar
// visível e, como reserva, a cada poucos segundos enquanto o canal não estiver
// conectado.
export function observarPartida(
  salaId: string,
  aoMudar: (partida: Partida | null) => void,
  aoMudarConexao: (estado: EstadoConexao) => void = () => {},
): () => void {
  const supabase = getSupabase();
  let ativo = true;
  let conectado = false;

  const recarregar = () => {
    buscarPartidaDaSala(salaId)
      .then((partida) => {
        if (ativo) aoMudar(partida);
      })
      .catch(() => {
        // Falha pontual de rede: a próxima tentativa recarrega a partida.
      });
  };

  const canal = supabase
    .channel(`partida-${salaId}-${++contadorCanalPartida}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "games",
        filter: `room_id=eq.${salaId}`,
      },
      recarregar,
    )
    .subscribe((status) => {
      if (!ativo) return;
      if (status === "SUBSCRIBED") {
        conectado = true;
        aoMudarConexao("conectado");
        recarregar();
      } else {
        conectado = false;
        aoMudarConexao("reconectando");
      }
    });

  const pararDeObservarRede = observarRede({
    aoVoltar: () => {
      if (!ativo) return;
      recarregar();
      if (navigator.onLine && supabase.realtime.isConnected()) {
        conectado = true;
        aoMudarConexao("conectado");
      }
    },
    aoPerder: () => {
      if (!ativo) return;
      conectado = false;
      aoMudarConexao("reconectando");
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

export async function iniciarNovaPartida(salaId: string): Promise<Partida> {
  const atual = await buscarPartidaDaSala(salaId);
  if (atual && atual.status === "in_progress") return atual;

  const { data, error } = await getSupabase()
    .from("games")
    .insert({ room_id: salaId })
    .select()
    .single();
  if (error) lancarErro("Não foi possível iniciar uma nova partida", error);
  return data as Partida;
}
