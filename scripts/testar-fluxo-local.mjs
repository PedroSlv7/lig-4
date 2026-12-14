// Validação completa do fluxo de jogo e ordenação de estado (Issue 15).
// Roda localmente, sem precisar de credenciais do Supabase.
import assert from "node:assert/strict";
import { JOGADOR_INICIAL, jogar } from "../src/game/jogadas.ts";
import { verificarVitoria } from "../src/game/vitoria.ts";
import { verificarEmpate } from "../src/game/empate.ts";
import { escolherPartidaMaisRecente } from "../src/lib/ordenacao.ts";

const LINHAS = 6;
const COLUNAS = 7;
const vazio = () => Array.from({ length: LINHAS }, () => Array(COLUNAS).fill(0));

let total = 0;
function teste(nome, fn) {
  fn();
  total++;
  console.log(`ok - ${nome}`);
}

function simularPartida(colunas) {
  let tabuleiro = vazio();
  let vezDe = JOGADOR_INICIAL;
  let status = "in_progress";
  let vitoria = null;
  let empate = false;
  let jogadas = 0;

  for (const coluna of colunas) {
    const r = jogar({ tabuleiro, vezDe, status }, vezDe, coluna);
    assert.equal(
      r.valida,
      true,
      `jogada #${jogadas + 1} na coluna ${coluna} deveria ser válida`,
    );
    tabuleiro = r.tabuleiro;
    vezDe = r.proximaVez;
    jogadas++;
    vitoria = verificarVitoria(tabuleiro);
    empate = verificarEmpate(tabuleiro, vitoria);
    if (vitoria) status = "won";
    else if (empate) status = "draw";
  }

  return { tabuleiro, vezDe, status, vitoria, empate, jogadas };
}

// 1. Alternância de turnos e validação de jogadas
teste("alternância de turnos, coluna cheia e fora da vez numa sequência real", () => {
  let tabuleiro = vazio();
  let vezDe = JOGADOR_INICIAL;

  // Enche a coluna 0 alternando jogadores 1 e 2 (6 peças).
  for (let i = 0; i < 6; i++) {
    const outro = vezDe === 1 ? 2 : 1;
    assert.deepEqual(
      jogar({ tabuleiro, vezDe, status: "in_progress" }, outro, 0),
      { valida: false, motivo: "fora_da_vez" },
    );

    const r = jogar({ tabuleiro, vezDe, status: "in_progress" }, vezDe, 0);
    assert.equal(r.valida, true);
    assert.equal(r.linha, 5 - i);
    assert.equal(r.tabuleiro[5 - i][0], vezDe);
    tabuleiro = r.tabuleiro;
    vezDe = r.proximaVez;
  }

  // Sétima peça na mesma coluna é recusada e não passa a vez.
  const cheia = jogar({ tabuleiro, vezDe, status: "in_progress" }, vezDe, 0);
  assert.deepEqual(cheia, { valida: false, motivo: "coluna_cheia" });
});

// 2. Vitórias nas quatro direções em partidas completas
teste("vitória vertical (jogador 1) com 4 células vencedoras exatas", () => {
  const p = simularPartida([0, 1, 0, 1, 0, 1, 0]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria?.vencedor, 1);
  assert.deepEqual(p.vitoria?.celulas, [
    { linha: 2, coluna: 0 },
    { linha: 3, coluna: 0 },
    { linha: 4, coluna: 0 },
    { linha: 5, coluna: 0 },
  ]);
});

teste("vitória horizontal (jogador 2) com 4 células vencedoras exatas", () => {
  const p = simularPartida([0, 3, 0, 4, 1, 5, 1, 6]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria?.vencedor, 2);
  assert.deepEqual(p.vitoria?.celulas, [
    { linha: 5, coluna: 3 },
    { linha: 5, coluna: 4 },
    { linha: 5, coluna: 5 },
    { linha: 5, coluna: 6 },
  ]);
});

teste("vitória diagonal descendo para a esquerda (jogador 1)", () => {
  const p = simularPartida([0, 1, 1, 2, 3, 2, 2, 3, 4, 3, 3]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria?.vencedor, 1);
  assert.deepEqual(p.vitoria?.celulas, [
    { linha: 2, coluna: 3 },
    { linha: 3, coluna: 2 },
    { linha: 4, coluna: 1 },
    { linha: 5, coluna: 0 },
  ]);
});

teste("vitória diagonal descendo para a direita (jogador 2)", () => {
  const p = simularPartida([0, 6, 5, 5, 4, 4, 3, 4, 3, 3, 1, 3]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria?.vencedor, 2);
  assert.deepEqual(p.vitoria?.celulas, [
    { linha: 2, coluna: 3 },
    { linha: 3, coluna: 4 },
    { linha: 4, coluna: 5 },
    { linha: 5, coluna: 6 },
  ]);
});

// 3. Empate completo e vitória na 42ª jogada
const COLUNAS_EMPATE = [
  0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1,
  2, 3, 3, 2, 3, 2, 3, 2, 2, 3, 2, 3,
  4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 4, 6, 4, 6, 6, 5, 6, 5,
];

teste("empate após 42 jogadas bloqueia novas jogadas", () => {
  const p = simularPartida(COLUNAS_EMPATE);
  assert.equal(p.jogadas, 42);
  assert.equal(p.status, "draw");
  assert.equal(p.empate, true);
  assert.equal(p.vitoria, null);
  assert.deepEqual(
    jogar({ tabuleiro: p.tabuleiro, vezDe: p.vezDe, status: p.status }, 1, 0),
    { valida: false, motivo: "partida_encerrada" },
  );
});

teste("vitória na última casa do tabuleiro cheio prevalece sobre empate", () => {
  // Baseia-se no tabuleiro de empate, trocando (0,0)-(0,3) para dar vitória na 42ª jogada.
  const t = simularPartida(COLUNAS_EMPATE).tabuleiro;
  t[0][0] = 1;
  t[0][1] = 1;
  t[0][2] = 1;
  t[0][3] = 1;
  const v = verificarVitoria(t);
  assert.ok(v);
  assert.equal(v.vencedor, 1);
  assert.equal(verificarEmpate(t, v), false);
});

// 4. Ordenação de estados em tempo real e reinício de partida
function partidaMock(parcial) {
  return {
    id: "g1",
    room_id: "r1",
    board: vazio(),
    current_turn: 1,
    status: "in_progress",
    winner_slot: null,
    move_count: 0,
    created_at: "2026-12-13T15:00:00.000Z",
    updated_at: "2026-12-13T15:00:00.000Z",
    ...parcial,
  };
}

teste("escolherPartidaMaisRecente descarta leitura atrasada da mesma partida", () => {
  const atual = partidaMock({ id: "g1", move_count: 5 });
  const atrasada = partidaMock({ id: "g1", move_count: 3 });
  assert.equal(escolherPartidaMaisRecente(atual, atrasada), atual);

  const nova = partidaMock({ id: "g1", move_count: 6 });
  assert.equal(escolherPartidaMaisRecente(atual, nova), nova);
});

teste("escolherPartidaMaisRecente aceita nova partida de revanche mesmo com move_count 0", () => {
  const encerrada = partidaMock({
    id: "g1",
    move_count: 7,
    status: "won",
    winner_slot: 1,
    created_at: "2026-12-13T15:00:00.000+00:00",
  });
  const revanche = partidaMock({
    id: "g2",
    move_count: 0,
    status: "in_progress",
    created_at: "2026-12-13T15:01:00Z",
  });
  assert.equal(escolherPartidaMaisRecente(encerrada, revanche), revanche);
  assert.equal(escolherPartidaMaisRecente(revanche, encerrada), revanche);
});

teste("escolherPartidaMaisRecente desempata de forma determinística quando timestamps empatam", () => {
  const a = partidaMock({
    id: "00000000-0000-0000-0000-000000000001",
    created_at: "2026-12-13T15:01:00.123456+00:00",
  });
  const b = partidaMock({
    id: "00000000-0000-0000-0000-000000000002",
    created_at: "2026-12-13T15:01:00.123456+00:00",
  });
  assert.equal(escolherPartidaMaisRecente(a, b), b);
  assert.equal(escolherPartidaMaisRecente(b, a), b);
});

console.log(`\n${total} testes de fluxo passaram.`);
