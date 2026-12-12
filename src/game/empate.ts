// Detecção de empate: tabuleiro cheio e nenhuma sequência de quatro. TypeScript
// puro: sem React, Next ou Supabase. Nenhuma função aqui altera o tabuleiro
// recebido.
import type { Tabuleiro } from "@/types/multiplayer";
import type { Vitoria } from "./vitoria";

// Verdadeiro quando todas as casas (6 x 7 = 42) estão ocupadas.
export function tabuleiroCheio(tabuleiro: Tabuleiro): boolean {
  const casas = tabuleiro.flat();
  return casas.length > 0 && casas.every((casa) => casa !== 0);
}

// Empate = tabuleiro cheio E nenhuma vitória. Recebe o resultado de
// verificarVitoria: se a última peça completou quatro em linha, a partida é
// vitória, mesmo com o tabuleiro cheio.
export function verificarEmpate(
  tabuleiro: Tabuleiro,
  vitoria: Vitoria | null,
): boolean {
  return vitoria === null && tabuleiroCheio(tabuleiro);
}
