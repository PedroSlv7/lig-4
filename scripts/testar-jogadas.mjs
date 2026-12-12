import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  JOGADOR_INICIAL,
  encontrarLinhaLivre,
  jogar,
  proximoJogador,
} from "../src/game/jogadas.ts";

const vazio = () => Array.from({ length: 6 }, () => Array(7).fill(0));
const estado = (tabuleiro, vezDe = 1, status = "in_progress") => ({
  tabuleiro,
  vezDe,
  status,
});

let total = 0;
function teste(nome, fn) {
  fn();
  total++;
  console.log(`ok - ${nome}`);
}

teste("a peça cai até a base de uma coluna vazia", () => {
  const r = jogar(estado(vazio()), 1, 3);
  assert.equal(r.valida, true);
  assert.equal(r.linha, 5);
  assert.equal(r.tabuleiro[5][3], 1);
});

teste("a segunda peça empilha sobre a primeira", () => {
  const primeira = jogar(estado(vazio()), 1, 0);
  const segunda = jogar(estado(primeira.tabuleiro, 2), 2, 0);
  assert.equal(segunda.linha, 4);
  assert.equal(segunda.tabuleiro[4][0], 2);
  assert.equal(segunda.tabuleiro[5][0], 1);
});

teste("o tabuleiro recebido não é alterado", () => {
  const original = vazio();
  jogar(estado(original), 1, 2);
  assert.deepEqual(original, vazio());
});

teste("coluna cheia não aceita peça e não altera o tabuleiro", () => {
  let tabuleiro = vazio();
  for (let i = 0; i < 6; i++) {
    const r = jogar(estado(tabuleiro, 1), 1, 4);
    assert.equal(r.valida, true);
    tabuleiro = r.tabuleiro;
  }
  assert.equal(encontrarLinhaLivre(tabuleiro, 4), null);
  const antes = JSON.stringify(tabuleiro);
  const r = jogar(estado(tabuleiro, 1), 1, 4);
  assert.deepEqual(r, { valida: false, motivo: "coluna_cheia" });
  assert.equal(JSON.stringify(tabuleiro), antes);
});

teste("jogada fora da vez é recusada", () => {
  const r = jogar(estado(vazio(), 1), 2, 0);
  assert.deepEqual(r, { valida: false, motivo: "fora_da_vez" });
});

teste("partida encerrada recusa jogadas", () => {
  for (const status of ["won", "draw"]) {
    const r = jogar(estado(vazio(), 1, status), 1, 0);
    assert.deepEqual(r, { valida: false, motivo: "partida_encerrada" });
  }
});

teste("coluna inexistente é recusada", () => {
  for (const coluna of [-1, 7, 1.5, Number.NaN]) {
    const r = jogar(estado(vazio()), 1, coluna);
    assert.deepEqual(r, { valida: false, motivo: "coluna_invalida" });
  }
});

// --- Issue 08: alternância de turnos ---

teste("o vermelho (jogador 1) começa: constante e padrão do banco", () => {
  assert.equal(JOGADOR_INICIAL, 1);
  const sql = readFileSync(
    new URL(
      "../supabase/migrations/20261211000000_modelo_inicial.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(sql, /current_turn smallint not null default 1/);
});

teste("proximoJogador alterna entre 1 e 2", () => {
  assert.equal(proximoJogador(1), 2);
  assert.equal(proximoJogador(2), 1);
});

teste("jogada válida devolve a vez do outro jogador", () => {
  assert.equal(jogar(estado(vazio(), 1), 1, 0).proximaVez, 2);
  assert.equal(jogar(estado(vazio(), 2), 2, 0).proximaVez, 1);
});

teste("os turnos alternam e cada peça fica com a cor de quem jogou", () => {
  let tabuleiro = vazio();
  let vezDe = JOGADOR_INICIAL;
  const quemJogou = [];
  for (const coluna of [0, 1, 0, 1, 2, 3]) {
    const r = jogar(estado(tabuleiro, vezDe), vezDe, coluna);
    assert.equal(r.valida, true);
    assert.equal(r.tabuleiro[r.linha][r.coluna], vezDe);
    quemJogou.push(vezDe);
    tabuleiro = r.tabuleiro;
    vezDe = r.proximaVez;
  }
  assert.deepEqual(quemJogou, [1, 2, 1, 2, 1, 2]);
});

teste("o mesmo jogador não joga duas vezes seguidas", () => {
  const primeira = jogar(estado(vazio(), 1), 1, 0);
  const repetida = jogar(estado(primeira.tabuleiro, primeira.proximaVez), 1, 1);
  assert.deepEqual(repetida, { valida: false, motivo: "fora_da_vez" });
});

teste("jogada recusada não passa a vez", () => {
  const r = jogar(estado(vazio(), 1), 2, 0);
  assert.equal("proximaVez" in r, false);
});

console.log(`\n${total} testes passaram.`);
