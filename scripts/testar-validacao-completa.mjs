// Validação completa ponta a ponta da Issue 15 contra o Supabase real, usando
// dois clientes independentes (simulando dois dispositivos/navegadores):
// - criação e entrada em sala (incluindo recusa de 3º jogador);
// - presença online, desconexão e reconexão;
// - alternância de turnos, validação de jogadas e jogadas simultâneas;
// - vitórias vertical, horizontal e nas duas diagonais + placar sincronizado;
// - empate em 42 jogadas + reinício (revanche) sincronizado nos dois clientes.
//
// Cria uma sala de teste; como não há DELETE no RLS, ela permanece no banco
// sem efeito para o jogo.
import { createClient } from "@supabase/supabase-js";
import { jogar } from "../src/game/jogadas.ts";
import { verificarVitoria } from "../src/game/vitoria.ts";
import { verificarEmpate } from "../src/game/empate.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !chave) {
  console.error("ERRO: variáveis ausentes. Preencha o .env.local.");
  process.exit(1);
}

const LIMITE_MS = 10000;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let total = 0;
let falhas = 0;
function conferir(ok, descricao) {
  total++;
  console.log(`${ok ? "OK   " : "FALHA"} ${descricao}`);
  if (!ok) falhas++;
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function esperar(condicao, limite = LIMITE_MS) {
  const inicio = Date.now();
  while (Date.now() - inicio < limite) {
    if (condicao()) return true;
    await pausa(100);
  }
  return false;
}

const clienteA = createClient(url, chave);
const clienteB = createClient(url, chave);
const clienteC = createClient(url, chave);

const codigo = Array.from(
  { length: 6 },
  () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)],
).join("");

async function lerPartidaAtual(cliente, salaId) {
  const { data, error } = await cliente
    .from("games")
    .select()
    .eq("room_id", salaId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

async function lerPlacar(cliente, salaId) {
  const { data, error } = await cliente
    .from("scores")
    .select()
    .eq("room_id", salaId);
  if (error) throw new Error(error.message);
  return data;
}

async function somarVitoria(cliente, jogadorId) {
  for (let i = 0; i < 5; i++) {
    const { data: atual, error } = await cliente
      .from("scores")
      .select("wins")
      .eq("player_id", jogadorId)
      .single();
    if (error) throw new Error(error.message);
    const { data, error: erroUpd } = await cliente
      .from("scores")
      .update({ wins: atual.wins + 1 })
      .eq("player_id", jogadorId)
      .eq("wins", atual.wins)
      .select();
    if (erroUpd) throw new Error(erroUpd.message);
    if (data && data.length > 0) return;
  }
  throw new Error("Não foi possível atualizar o placar");
}

async function registrarJogadaCliente(cliente, partida, slot, coluna) {
  const r = jogar(
    {
      tabuleiro: partida.board,
      vezDe: partida.current_turn,
      status: partida.status,
    },
    slot,
    coluna,
  );
  if (!r.valida) return { valida: false, motivo: r.motivo, partida: null };

  const vitoria = verificarVitoria(r.tabuleiro);
  const empate = verificarEmpate(r.tabuleiro, vitoria);

  const { data, error } = await cliente
    .from("games")
    .update({
      board: r.tabuleiro,
      current_turn: r.proximaVez,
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
  if (error) throw new Error(error.message);
  return { valida: true, vitoria, empate, partida: data };
}

async function iniciarNovaPartida(cliente, salaId) {
  const { data, error } = await cliente
    .from("games")
    .insert({ room_id: salaId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

function assinar(canal) {
  return new Promise((resolver, rejeitar) => {
    const limite = setTimeout(() => rejeitar(new Error("TIMEOUT")), LIMITE_MS);
    canal.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(limite);
        setTimeout(() => resolver(canal), 600);
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(limite);
        rejeitar(new Error(status));
      }
    });
  });
}

try {
  // 1. Criação da sala pelo Cliente A
  const { data: sala, error: erroSala } = await clienteA
    .from("rooms")
    .insert({ code: codigo })
    .select()
    .single();
  if (erroSala) throw new Error(erroSala.message);

  const { data: jogador1, error: erroJ1 } = await clienteA
    .from("players")
    .insert({ room_id: sala.id, slot: 1, nickname: "Ana" })
    .select()
    .single();
  if (erroJ1) throw new Error(erroJ1.message);

  const { data: partidaInicial, error: erroP1 } = await clienteA
    .from("games")
    .insert({ room_id: sala.id })
    .select()
    .single();
  if (erroP1) throw new Error(erroP1.message);

  const { error: erroS1 } = await clienteA
    .from("scores")
    .insert({ player_id: jogador1.id, room_id: sala.id });
  if (erroS1) throw new Error(erroS1.message);

  conferir(
    sala.status === "waiting" &&
      partidaInicial.current_turn === 1 &&
      partidaInicial.move_count === 0,
    `Sala ${codigo} criada em espera com Jogador 1 (vermelho) começando`,
  );

  // Cliente A assina entrada de jogadores, mudanças da partida e placar
  let jogadoresVistosPorA = 1;
  let ultimaPartidaA = partidaInicial;
  let ultimoPlacarA = [];
  let ultimaPartidaB = partidaInicial;
  let ultimoPlacarB = [];

  await assinar(
    clienteA.channel(`validacao-jogadores-a-${Date.now()}`).on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "players",
        filter: `room_id=eq.${sala.id}`,
      },
      async () => {
        const { data } = await clienteA
          .from("players")
          .select()
          .eq("room_id", sala.id);
        jogadoresVistosPorA = data?.length ?? 0;
      },
    ),
  );

  // 2. Entrada do Cliente B e recusa de 3º jogador
  const { data: jogador2, error: erroJ2 } = await clienteB
    .from("players")
    .insert({ room_id: sala.id, slot: 2, nickname: "Bruno" })
    .select()
    .single();
  if (erroJ2) throw new Error(erroJ2.message);

  const { error: erroS2 } = await clienteB
    .from("scores")
    .insert({ player_id: jogador2.id, room_id: sala.id });
  if (erroS2) throw new Error(erroS2.message);

  await clienteB
    .from("rooms")
    .update({ status: "playing" })
    .eq("id", sala.id)
    .eq("status", "waiting");

  const aViuB = await esperar(() => jogadoresVistosPorA === 2);
  conferir(aViuB, "Cliente A recebeu a entrada do Jogador 2 em tempo real");

  const { error: erroJ3 } = await clienteC
    .from("players")
    .insert({ room_id: sala.id, slot: 2, nickname: "Carlos" });
  conferir(
    erroJ3?.code === "23505",
    "Terceiro jogador foi impedido de entrar em sala já completa",
  );

  // Assina partidas e placar nos dois clientes
  await assinar(
    clienteA.channel(`validacao-partida-a-${Date.now()}`).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "games",
        filter: `room_id=eq.${sala.id}`,
      },
      (payload) => {
        ultimaPartidaA = payload.new;
      },
    ),
  );

  await assinar(
    clienteB.channel(`validacao-partida-b-${Date.now()}`).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "games",
        filter: `room_id=eq.${sala.id}`,
      },
      (payload) => {
        ultimaPartidaB = payload.new;
      },
    ),
  );

  await assinar(
    clienteA.channel(`validacao-placar-a-${Date.now()}`).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "scores",
        filter: `room_id=eq.${sala.id}`,
      },
      async () => {
        ultimoPlacarA = await lerPlacar(clienteA, sala.id);
      },
    ),
  );

  await assinar(
    clienteB.channel(`validacao-placar-b-${Date.now()}`).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "scores",
        filter: `room_id=eq.${sala.id}`,
      },
      async () => {
        ultimoPlacarB = await lerPlacar(clienteB, sala.id);
      },
    ),
  );

  // 3. Presença online, desconexão e reconexão
  let onlineA = [];
  const canalPresencaA = clienteA.channel(`presenca-${sala.id}`, {
    config: { presence: { key: jogador1.id } },
  });
  canalPresencaA.on("presence", { event: "sync" }, () => {
    onlineA = Object.keys(canalPresencaA.presenceState());
  });
  await assinar(canalPresencaA);
  await canalPresencaA.track({ entrou_em: new Date().toISOString() });

  const canalPresencaB = clienteB.channel(`presenca-${sala.id}`, {
    config: { presence: { key: jogador2.id } },
  });
  await assinar(canalPresencaB);
  await canalPresencaB.track({ entrou_em: new Date().toISOString() });

  const ambosOnline = await esperar(
    () => onlineA.includes(jogador1.id) && onlineA.includes(jogador2.id),
  );
  conferir(ambosOnline, "Presença detectou os dois jogadores online");

  await clienteB.removeChannel(canalPresencaB);
  const bSaiu = await esperar(() => !onlineA.includes(jogador2.id));
  conferir(bSaiu, "Desconexão do Jogador 2 foi detectada pelo Jogador 1");

  const canalPresencaB2 = clienteB.channel(`presenca-${sala.id}`, {
    config: { presence: { key: jogador2.id } },
  });
  await assinar(canalPresencaB2);
  await canalPresencaB2.track({ entrou_em: new Date().toISOString() });
  const bVoltou = await esperar(() => onlineA.includes(jogador2.id));
  conferir(bVoltou, "Reconexão do Jogador 2 foi detectada pelo Jogador 1");

  // Helper para executar uma partida alternada entre A (slot 1) e B (slot 2)
  async function jogarPartidaSincronizada(partidaBase, colunas) {
    let atual = partidaBase;
    for (const coluna of colunas) {
      const slot = atual.current_turn;
      const cliente = slot === 1 ? clienteA : clienteB;
      const res = await registrarJogadaCliente(cliente, atual, slot, coluna);
      if (!res.valida || !res.partida) {
        throw new Error(`Jogada falhou na coluna ${coluna} (slot ${slot})`);
      }
      atual = res.partida;
    }

    const syncOk = await esperar(
      () =>
        ultimaPartidaA?.id === atual.id &&
        ultimaPartidaA?.move_count === atual.move_count &&
        ultimaPartidaB?.id === atual.id &&
        ultimaPartidaB?.move_count === atual.move_count,
    );
    return { atual, syncOk };
  }

  // 4. Jogada fora da vez recusada + Partida 1: Vitória vertical (Jogador 1)
  const foraDaVez = await registrarJogadaCliente(
    clienteB,
    partidaInicial,
    2,
    0,
  );
  conferir(
    foraDaVez.valida === false && foraDaVez.motivo === "fora_da_vez",
    "Jogada fora da vez do Jogador 2 foi recusada",
  );

  const p1 = await jogarPartidaSincronizada(
    partidaInicial,
    [0, 1, 0, 1, 0, 1, 0],
  );
  conferir(
    p1.atual.status === "won" &&
      p1.atual.winner_slot === 1 &&
      p1.syncOk &&
      JSON.stringify(ultimaPartidaA.board) ===
        JSON.stringify(ultimaPartidaB.board),
    "Partida 1 (vitória vertical do Jogador 1) sincronizada nos dois clientes",
  );

  await somarVitoria(clienteA, jogador1.id);
  const placar1Ok = await esperar(
    () =>
      ultimoPlacarA.find((p) => p.player_id === jogador1.id)?.wins === 1 &&
      ultimoPlacarB.find((p) => p.player_id === jogador1.id)?.wins === 1,
  );
  conferir(placar1Ok, "Placar 1x0 sincronizado nos dois clientes");

  const aposVitoria = await registrarJogadaCliente(clienteB, p1.atual, 2, 2);
  conferir(
    aposVitoria.valida === false && aposVitoria.motivo === "partida_encerrada",
    "Jogada após vitória foi recusada",
  );

  // 5. Reinício + Partida 2: Vitória horizontal (Jogador 2)
  const partida2 = await iniciarNovaPartida(clienteB, sala.id);
  const reinicio1Ok = await esperar(
    () =>
      ultimaPartidaA?.id === partida2.id &&
      ultimaPartidaA?.move_count === 0 &&
      ultimaPartidaB?.id === partida2.id,
  );
  conferir(reinicio1Ok, "Reinício após vitória sincronizado nos dois clientes");

  const p2 = await jogarPartidaSincronizada(
    partida2,
    [0, 3, 0, 4, 1, 5, 1, 6],
  );
  conferir(
    p2.atual.status === "won" && p2.atual.winner_slot === 2 && p2.syncOk,
    "Partida 2 (vitória horizontal do Jogador 2) sincronizada nos dois clientes",
  );
  await somarVitoria(clienteB, jogador2.id);

  // 6. Reinício + Partida 3: Vitória diagonal descendo para a esquerda (Jogador 1)
  const partida3 = await iniciarNovaPartida(clienteA, sala.id);
  const p3 = await jogarPartidaSincronizada(
    partida3,
    [0, 1, 1, 2, 3, 2, 2, 3, 4, 3, 3],
  );
  conferir(
    p3.atual.status === "won" && p3.atual.winner_slot === 1 && p3.syncOk,
    "Partida 3 (vitória diagonal ↙ do Jogador 1) sincronizada nos dois clientes",
  );
  await somarVitoria(clienteA, jogador1.id);

  // 7. Reinício + Partida 4: Vitória diagonal descendo para a direita (Jogador 2)
  const partida4 = await iniciarNovaPartida(clienteB, sala.id);
  const p4 = await jogarPartidaSincronizada(
    partida4,
    [0, 6, 5, 5, 4, 4, 3, 4, 3, 3, 1, 3],
  );
  conferir(
    p4.atual.status === "won" && p4.atual.winner_slot === 2 && p4.syncOk,
    "Partida 4 (vitória diagonal ↘ do Jogador 2) sincronizada nos dois clientes",
  );
  await somarVitoria(clienteB, jogador2.id);

  const placar2x2Ok = await esperar(
    () =>
      ultimoPlacarA.find((p) => p.player_id === jogador1.id)?.wins === 2 &&
      ultimoPlacarA.find((p) => p.player_id === jogador2.id)?.wins === 2 &&
      ultimoPlacarB.find((p) => p.player_id === jogador1.id)?.wins === 2 &&
      ultimoPlacarB.find((p) => p.player_id === jogador2.id)?.wins === 2,
  );
  conferir(placar2x2Ok, "Placar acumulado 2x2 sincronizado nos dois clientes");

  // 8. Reinício + Partida 5: Empate em 42 jogadas + reinício + placar preservado
  const partida5 = await iniciarNovaPartida(clienteA, sala.id);
  const COLUNAS_EMPATE = [
    0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1,
    2, 3, 3, 2, 3, 2, 3, 2, 2, 3, 2, 3,
    4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 4, 6, 4, 6, 6, 5, 6, 5,
  ];
  const p5 = await jogarPartidaSincronizada(partida5, COLUNAS_EMPATE);
  conferir(
    p5.atual.status === "draw" &&
      p5.atual.winner_slot === null &&
      p5.atual.move_count === 42 &&
      p5.syncOk,
    "Partida 5 (empate em 42 jogadas) sincronizada nos dois clientes",
  );

  const placarAposEmpate = await lerPlacar(clienteA, sala.id);
  conferir(
    placarAposEmpate.find((p) => p.player_id === jogador1.id)?.wins === 2 &&
      placarAposEmpate.find((p) => p.player_id === jogador2.id)?.wins === 2,
    "Empate não alterou o placar (mantido em 2x2)",
  );

  const partida6 = await iniciarNovaPartida(clienteB, sala.id);
  const reinicioEmpateOk = await esperar(
    () =>
      ultimaPartidaA?.id === partida6.id &&
      ultimaPartidaB?.id === partida6.id &&
      ultimaPartidaA?.status === "in_progress" &&
      ultimaPartidaA?.move_count === 0,
  );
  conferir(
    reinicioEmpateOk,
    "Reinício após empate sincronizado nos dois clientes",
  );

  const finalA = await lerPartidaAtual(clienteA, sala.id);
  const finalB = await lerPartidaAtual(clienteB, sala.id);
  conferir(
    finalA.id === partida6.id && finalB.id === partida6.id,
    "Leitura direta do banco devolve a mesma partida atual para os dois clientes",
  );
} catch (erro) {
  console.error("ERRO inesperado:", erro.message);
  falhas++;
} finally {
  await clienteA.removeAllChannels();
  await clienteB.removeAllChannels();
  await clienteC.removeAllChannels();
}

console.log(
  falhas === 0
    ? `\nTodos os ${total} testes completos passaram.`
    : `\n${falhas} de ${total} teste(s) falharam.`,
);
process.exit(falhas === 0 ? 0 : 1);
