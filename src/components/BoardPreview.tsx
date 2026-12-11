import Disc, { type DiscColor } from "./Disc";
import styles from "./BoardPreview.module.css";

// Exemplo estático: 6 linhas (de cima para baixo) x 7 colunas.
// R = vermelha, B = azul, . = vazio
const EXEMPLO = [
  ".......",
  ".......",
  "B......",
  "BR.....",
  "RBBR...",
  "BRRBR..",
];

const CORES: Record<string, DiscColor> = {
  R: "red",
  B: "blue",
  ".": "empty",
};

export default function BoardPreview() {
  return (
    <div
      className={styles.board}
      role="img"
      aria-label="Exemplo de tabuleiro do Lig-4 com 7 colunas e 6 linhas"
    >
      {EXEMPLO.flatMap((linha, i) =>
        linha.split("").map((celula, j) => (
          <div key={`${i}-${j}`} className={styles.cell}>
            <Disc color={CORES[celula]} />
          </div>
        )),
      )}
    </div>
  );
}
