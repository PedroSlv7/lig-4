import assert from "node:assert/strict";
import { jogar } from "../src/game/jogadas.ts";
import { verificarVitoria } from "../src/game/vitoria.ts";

const LINHAS = 6;
const COLUNAS = 7;
const vazio = () => Array.from({ length: LINHAS }, () => Array(COLUNAS).fill(0));

// Monta um tabuleiro com as peças [linha, coluna] do jogador informado.
function comPecas(jogador, posicoes, base = vazio()) {
  for (const [l, c] of posicoes) base[l][c] = jogador;
  return base;
}

// Gera todas as sequências de 4 posições de uma direção que cabem no tabuleiro.
function sequencias(dl, dc) {
  const lista = [];
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      const fimL = l + dl * 3;
      const fimC = c + dc * 3;
      if (fimL < 0 || fimL >= LINHAS || fimC < 0 || fimC >= COLUNAS) continue;
      lista.push([0, 1, 2, 3].map((i) => [l + dl * i, c + dc * i]));
    }
  }
  return lista;
}

let total = 0;
function teste(nome, fn) {
  fn();
  total++;
  console.log(`ok - ${nome}`);
}

teste("tabuleiro vazio não tem vencedor", () => {
  assert.equal(verificarVitoria(vazio()), null);
});

const direcoes = [
  ["horizontal", 0, 1, 24],
  ["vertical", 1, 0, 21],
  ["diagonal descendo para a direita", 1, 1, 12],
  ["diagonal descendo para a esquerda", 1, -1, 12],
];

for (const [nome, dl, dc, esperado] of direcoes) {
  teste(`vitória ${nome}: todas as ${esperado} posições possíveis`, () => {
    const lista = sequencias(dl, dc);
    assert.equal(lista.length, esperado);
    for (const jogador of [1, 2]) {
      for (const seq of lista) {
        const r = verificarVitoria(comPecas(jogador, seq));
        assert.ok(r, `não detectou ${JSON.stringify(seq)}`);
        assert.equal(r.vencedor, jogador);
        assert.equal(r.celulas.length, 4);
        const achadas = r.celulas.map((x) => [x.linha, x.coluna]);
        assert.deepEqual(
          achadas.sort((a, b) => a[0] - b[0] || a[1] - b[1]),
          [...seq].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
        );
      }
    }
  });

  teste(`sem falso positivo: 3 peças em ${nome}`, () => {
    for (const seq of sequencias(dl, dc)) {
      assert.equal(verificarVitoria(comPecas(1, seq.slice(0, 3))), null);
      assert.equal(verificarVitoria(comPecas(1, seq.slice(1))), null);
    }
  });

  teste(`sem falso positivo: sequência de ${nome} quebrada por outra cor`, () => {
    for (const seq of sequencias(dl, dc)) {
      for (let quebra = 0; quebra < 4; quebra++) {
        const t = comPecas(1, seq);
        const [l, c] = seq[quebra];
        t[l][c] = 2;
        assert.equal(verificarVitoria(t), null);
      }
    }
  });
}

teste("cinco ou mais em linha também contam como vitória", () => {
  const r = verificarVitoria(
    comPecas(2, [
      [5, 0],
      [5, 1],
      [5, 2],
      [5, 3],
      [5, 4],
    ]),
  );
  assert.equal(r.vencedor, 2);
});

teste("o fim de uma linha e o começo da seguinte não formam sequência", () => {
  const t = comPecas(1, [
    [4, 5],
    [4, 6],
    [5, 0],
    [5, 1],
  ]);
  assert.equal(verificarVitoria(t), null);
});

teste("peças de jogadores diferentes não se somam", () => {
  const t = vazio();
  t[5][0] = 1;
  t[5][1] = 2;
  t[5][2] = 1;
  t[5][3] = 2;
  assert.equal(verificarVitoria(t), null);
});

teste("o tabuleiro recebido não é alterado", () => {
  const t = comPecas(1, [
    [5, 0],
    [5, 1],
    [5, 2],
    [5, 3],
  ]);
  const antes = JSON.stringify(t);
  verificarVitoria(t);
  assert.equal(JSON.stringify(t), antes);
});

teste("tabuleiro cheio sem quatro em linha não tem vencedor", () => {
  // Colunas em blocos de 2 peças, alternando o início a cada coluna.
  const t = vazio();
  const padrao = [
    [1, 1, 2, 2, 1, 1],
    [2, 2, 1, 1, 2, 2],
  ];
  for (let c = 0; c < COLUNAS; c++) {
    for (let l = 0; l < LINHAS; l++) t[l][c] = padrao[c % 2][l];
  }
  assert.equal(verificarVitoria(t), null);
});

// --- Partida completa: o vencedor é quem completou a sequência ---

function disputar(colunas) {
  let tabuleiro = vazio();
  let vezDe = 1;
  let status = "in_progress";
  let vitoria = null;
  let ultimo = null;
  for (const coluna of colunas) {
    const r = jogar({ tabuleiro, vezDe, status }, vezDe, coluna);
    assert.equal(r.valida, true, `jogada inválida na coluna ${coluna}`);
    ultimo = vezDe;
    tabuleiro = r.tabuleiro;
    vezDe = r.proximaVez;
    vitoria = verificarVitoria(tabuleiro);
    if (vitoria) status = "won";
  }
  return { tabuleiro, vezDe, status, vitoria, ultimo };
}

teste("vitória vertical do jogador 1 numa partida real", () => {
  const p = disputar([0, 1, 0, 1, 0, 1, 0]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria.vencedor, 1);
  assert.equal(p.ultimo, 1);
});

teste("vitória horizontal do jogador 2 numa partida real", () => {
  const p = disputar([0, 3, 0, 4, 1, 5, 1, 6]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria.vencedor, 2);
  assert.equal(p.ultimo, 2);
});

teste("vitória diagonal numa partida real", () => {
  // Jogador 1 forma (5,0), (4,1), (3,2), (2,3).
  const p = disputar([0, 1, 1, 2, 3, 2, 2, 3, 4, 3, 3]);
  assert.equal(p.status, "won");
  assert.equal(p.vitoria.vencedor, 1);
});

teste("não há vitória antes da quarta peça", () => {
  const p = disputar([0, 1, 0, 1, 0, 1]);
  assert.equal(p.status, "in_progress");
  assert.equal(p.vitoria, null);
});

teste("depois da vitória novas jogadas são recusadas", () => {
  const p = disputar([0, 1, 0, 1, 0, 1, 0]);
  for (const jogador of [1, 2]) {
    for (const coluna of [0, 1, 2]) {
      const r = jogar(
        { tabuleiro: p.tabuleiro, vezDe: p.vezDe, status: p.status },
        jogador,
        coluna,
      );
      assert.deepEqual(r, { valida: false, motivo: "partida_encerrada" });
    }
  }
});

console.log(`\n${total} testes passaram.`);
