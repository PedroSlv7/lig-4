import Board from "./Board";
import type { Tabuleiro } from "@/types/multiplayer";

// Exemplo estático: 6 linhas (de cima para baixo) x 7 colunas.
// 0 = vazio, 1 = vermelha, 2 = azul
const EXEMPLO: Tabuleiro = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0, 0, 0],
  [2, 1, 0, 0, 0, 0, 0],
  [1, 2, 2, 1, 0, 0, 0],
  [2, 1, 1, 2, 1, 0, 0],
];

export default function BoardPreview() {
  return (
    <Board
      tabuleiro={EXEMPLO}
      rotulo="Exemplo de tabuleiro do Lig-4 com 7 colunas e 6 linhas"
    />
  );
}
