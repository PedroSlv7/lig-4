// Teste da sincronização com o Supabase de verdade: dois clientes (dois
// "dispositivos") na mesma partida. Cria uma sala de teste; como não há
// DELETE no RLS, ela fica no banco, sem efeito para o jogo.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !chave) {
  console.error("ERRO: variáveis ausentes. Preencha o .env.local.");
  process.exit(1);
}

const LIMITE_MS = 8000;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let falhas = 0;
function conferir(ok, descricao) {
  console.log(`${ok ? "OK   " : "FALHA"} ${descricao}`);
  if (!ok) falhas++;
}

const pausa = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

async function esperar(condicao) {
  const inicio = Date.now();
  while (Date.now() - inicio < LIMITE_MS) {
    if (condicao()) return true;
    await pausa(100);
  }
  return false;
}

const clienteA = createClient(url, chave);
const clienteB = createClient(url, chave);

const codigo = Array.from(
  { length: 6 },
  () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)],
).join("");

const { data: sala, error: erroSala } = await clienteA
  .from("rooms")
  .insert({ code: codigo })
  .select()
  .single();
if (erroSala) {
  console.error("ERRO ao criar a sala de teste:", erroSala.message);
  process.exit(1);
}

const { data: inicial, error: erroPartida } = await clienteA
  .from("games")
  .insert({ room_id: sala.id })
  .select()
  .single();
if (erroPartida) {
  console.error("ERRO ao criar a partida de teste:", erroPartida.message);
  process.exit(1);
}

const recebidosB = [];

function assinarB() {
  return new Promise((resolver, rejeitar) => {
    const limite = setTimeout(() => rejeitar(new Error("TIMEOUT")), LIMITE_MS);
    const canal = clienteB
      .channel(`teste-b-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "games",
          filter: `room_id=eq.${sala.id}`,
        },
        (payload) => recebidosB.push(payload.new),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(limite);
          setTimeout(() => resolver(canal), 1500);
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(limite);
          rejeitar(new Error(status));
        }
      });
  });
}

function comPeca(tabuleiro, coluna, jogador) {
  const copia = tabuleiro.map((linha) => [...linha]);
  for (let linha = copia.length - 1; linha >= 0; linha--) {
    if (copia[linha][coluna] === 0) {
      copia[linha][coluna] = jogador;
      return copia;
    }
  }
  throw new Error("coluna cheia");
}

// Mesma regra de registrarJogada: só vale se a partida ainda está como foi lida.
async function jogar(cliente, lida, coluna) {
  const { data, error } = await cliente
    .from("games")
    .update({
      board: comPeca(lida.board, coluna, lida.current_turn),
      current_turn: lida.current_turn === 1 ? 2 : 1,
      move_count: lida.move_count + 1,
      status: "in_progress",
      winner_slot: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", lida.id)
    .eq("move_count", lida.move_count)
    .eq("current_turn", lida.current_turn)
    .eq("status", "in_progress")
    .select()
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function lerPartida(cliente) {
  const { data, error } = await cliente
    .from("games")
    .select()
    .eq("id", inicial.id)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

try {
  let canalB = await assinarB();
  conferir(true, "Cliente B conectado ao Realtime");

  // 1. Uma jogada de A aparece em B sem recarregar.
  const jogada1 = await jogar(clienteA, inicial, 3);
  conferir(jogada1 !== null, "A registrou a jogada 1");
  const recebeu = await esperar(() =>
    recebidosB.some((p) => p.move_count === 1),
  );
  conferir(recebeu, "B recebeu a jogada de A sem recarregar");
  const eventoB = recebidosB.find((p) => p.move_count === 1);
  conferir(
    eventoB?.board?.[5]?.[3] === 1 && eventoB?.current_turn === 2,
    "B viu a peça de A e a vez do jogador 2",
  );

  // 2. Duas jogadas simultâneas sobre o mesmo estado: só uma é aceita.
  const [resultadoA, resultadoB] = await Promise.all([
    jogar(clienteA, jogada1, 0),
    jogar(clienteB, jogada1, 6),
  ]);
  const aceitas = [resultadoA, resultadoB].filter((r) => r !== null).length;
  conferir(aceitas === 1, "Duas jogadas simultâneas: só uma foi aceita");
  const aposConflito = await lerPartida(clienteA);
  const pecas = aposConflito.board.flat().filter((c) => c !== 0).length;
  conferir(
    aposConflito.move_count === 2 && pecas === 2,
    "Estado consistente após o conflito (2 jogadas, 2 peças)",
  );

  // 3. Jogada feita sobre um estado antigo é recusada.
  const atrasada = await jogar(clienteB, jogada1, 2);
  conferir(atrasada === null, "Jogada sobre estado antigo foi recusada");

  // 4. B fica desconectado, A joga, B reconecta e recupera o estado.
  await clienteB.removeChannel(canalB);
  const jogada3 = await jogar(clienteA, aposConflito, 1);
  conferir(jogada3 !== null, "A jogou enquanto B estava desconectado");
  canalB = await assinarB();
  const recuperada = await lerPartida(clienteB);
  conferir(
    recuperada.move_count === 3,
    "B reconectou, recarregou e recuperou a jogada perdida",
  );
} catch (erro) {
  console.error("ERRO inesperado:", erro.message);
  falhas++;
} finally {
  await clienteA.removeAllChannels();
  await clienteB.removeAllChannels();
}

console.log(
  falhas === 0
    ? "\nTodos os testes passaram."
    : `\n${falhas} teste(s) falharam.`,
);
process.exit(falhas === 0 ? 0 : 1);
