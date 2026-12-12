// Detecção de vitória: quatro peças consecutivas do mesmo jogador na
// horizontal, na vertical ou em uma das duas diagonais. TypeScript puro:
// sem React, Next ou Supabase. Nenhuma função aqui altera o tabuleiro recebido.
import type { SlotJogador, Tabuleiro } from "@/types/multiplayer";

export const TAMANHO_DA_SEQUENCIA = 4;

export interface CelulaVencedora {
  linha: number;
  coluna: number;
}

export interface Vitoria {
  vencedor: SlotJogador;
  celulas: CelulaVencedora[];
}

// [deslocamento de linha, deslocamento de coluna]. Linha 0 é o topo.
// Cada direção é testada a partir de toda peça, então as quatro cobrem
// também os sentidos opostos.
const DIRECOES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // diagonal descendo para a direita
  [1, -1], // diagonal descendo para a esquerda
];

// Devolve o vencedor e as quatro peças da sequência, ou null se ninguém
// completou quatro em linha.
export function verificarVitoria(tabuleiro: Tabuleiro): Vitoria | null {
  for (let linha = 0; linha < tabuleiro.length; linha++) {
    for (let coluna = 0; coluna < tabuleiro[linha].length; coluna++) {
      const jogador = tabuleiro[linha][coluna];
      if (jogador === 0) continue;

      for (const [dl, dc] of DIRECOES) {
        const celulas: CelulaVencedora[] = [];
        for (let i = 0; i < TAMANHO_DA_SEQUENCIA; i++) {
          const l = linha + dl * i;
          const c = coluna + dc * i;
          if (tabuleiro[l]?.[c] !== jogador) break;
          celulas.push({ linha: l, coluna: c });
        }
        if (celulas.length === TAMANHO_DA_SEQUENCIA) {
          return { vencedor: jogador, celulas };
        }
      }
    }
  }
  return null;
}
