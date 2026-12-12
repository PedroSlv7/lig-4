import assert from "node:assert/strict";
import { jogar } from "../src/game/jogadas.ts";
import { verificarVitoria } from "../src/game/vitoria.ts";
import { tabuleiroCheio, verificarEmpate } from "../src/game/empate.ts";

const LINHAS = 6;
const COLUNAS = 7;
const vazio = () => Array.from({ length: LINHAS }, () => Array(COLUNAS).fill(0));

let total = 0;
function teste(nome, fn) {
  fn();
  total++;
  console.log(`ok - ${nome}`);
}

// Tabuleiro cheio, 21 peças de cada jogador e nenhuma sequência de quatro:
// as cores alternam por coluna e invertem nos blocos de linhas abaixo.
const BLOCOS = [0, 0, 1, 1, 1, 0];
function tabuleiroDeEmpate() {
  const t = vazio();
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      t[l][c] = (c % 2 === 0) === (BLOCOS[l] === 0) ? 1 : 2;
    }
  }
  return t;
}

// 42 jogadas válidas, alternando jogador 1 e 2, que levam ao tabuleiro acima.
const COLUNAS_DA_PARTIDA = [
  0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1,
  2, 3, 3, 2, 3, 2, 3, 2, 2, 3, 2, 3,
  4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 4, 6, 4, 6, 6, 5, 6, 5,
];

function disputar(colunas) {
  let tabuleiro = vazio();
  let vezDe = 1;
  let status = "in_progress";
  const historico = [];
  for (const coluna of colunas) {
    const r = jogar({ tabuleiro, vezDe, status }, vezDe, coluna);
    assert.equal(r.valida, true, `jogada inválida na coluna ${coluna}`);
    tabuleiro = r.tabuleiro;
    vezDe = r.proximaVez;
    const vitoria = verificarVitoria(tabuleiro);
    const empate = verificarEmpate(tabuleiro, vitoria);
    if (vitoria) status = "won";
    else if (empate) status = "draw";
    historico.push({ vitoria, empate });
  }
  return { tabuleiro, vezDe, status, historico };
}

const contar = (tabuleiro, jogador) =>
  tabuleiro.flat().filter((casa) => casa === jogador).length;

teste("tabuleiro vazio não está cheio nem empatado", () => {
  assert.equal(tabuleiroCheio(vazio()), false);
  assert.equal(verificarEmpate(vazio(), null), false);
});

teste("o tabuleiro de teste tem 42 casas, 21 de cada jogador e nenhuma vitória", () => {
  const t = tabuleiroDeEmpate();
  assert.equal(t.flat().length, 42);
  assert.equal(contar(t, 1), 21);
  assert.equal(contar(t, 2), 21);
  assert.equal(verificarVitoria(t), null);
});

teste("tabuleiro cheio e sem vencedor é empate", () => {
  const t = tabuleiroDeEmpate();
  assert.equal(tabuleiroCheio(t), true);
  assert.equal(verificarEmpate(t, verificarVitoria(t)), true);
});

teste("com uma casa vazia não é empate, em qualquer posição", () => {
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      const t = tabuleiroDeEmpate();
      t[l][c] = 0;
      assert.equal(tabuleiroCheio(t), false);
      assert.equal(verificarEmpate(t, verificarVitoria(t)), false);
    }
  }
});

teste("tabuleiro cheio com vencedor não é empate", () => {
  const t = vazio().map((linha) => linha.map(() => 1));
  const vitoria = verificarVitoria(t);
  assert.ok(vitoria);
  assert.equal(tabuleiroCheio(t), true);
  assert.equal(verificarEmpate(t, vitoria), false);
});

teste("partida real de 42 jogadas termina em empate", () => {
  assert.equal(COLUNAS_DA_PARTIDA.length, 42);
  const p = disputar(COLUNAS_DA_PARTIDA);
  assert.equal(p.status, "draw");
  assert.deepEqual(p.tabuleiro, tabuleiroDeEmpate());
  assert.equal(contar(p.tabuleiro, 1), 21);
  assert.equal(contar(p.tabuleiro, 2), 21);
});

teste("o empate só é reconhecido na última jogada e nunca há vitória", () => {
  const { historico } = disputar(COLUNAS_DA_PARTIDA);
  assert.ok(historico.every((h) => h.vitoria === null));
  assert.ok(historico.slice(0, -1).every((h) => h.empate === false));
  assert.equal(historico.at(-1).empate, true);
});

teste("depois do empate novas jogadas são recusadas", () => {
  const p = disputar(COLUNAS_DA_PARTIDA);
  for (const jogador of [1, 2]) {
    for (const coluna of [-1, 0, 1, 2, 3, 4, 5, 6, 7]) {
      const r = jogar(
        { tabuleiro: p.tabuleiro, vezDe: p.vezDe, status: p.status },
        jogador,
        coluna,
      );
      assert.deepEqual(r, { valida: false, motivo: "partida_encerrada" });
    }
  }
});

teste("o tabuleiro recebido não é alterado", () => {
  const t = tabuleiroDeEmpate();
  const antes = JSON.stringify(t);
  tabuleiroCheio(t);
  verificarEmpate(t, null);
  assert.equal(JSON.stringify(t), antes);
});

console.log(`\n${total} testes passaram.`);
