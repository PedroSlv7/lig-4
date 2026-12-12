import Disc, { type DiscColor } from "./Disc";
import type { Celula, Tabuleiro } from "@/types/multiplayer";
import styles from "./Board.module.css";

export const COLUNAS = 7;
export const LINHAS = 6;

// Jogador 1 = vermelha, jogador 2 = azul, 0 = espaço vazio.
const COR_POR_CELULA: Record<Celula, DiscColor> = {
  0: "empty",
  1: "red",
  2: "blue",
};

export function criarTabuleiroVazio(): Tabuleiro {
  return Array.from({ length: LINHAS }, () => Array<Celula>(COLUNAS).fill(0));
}

const TABULEIRO_VAZIO = criarTabuleiroVazio();

type BoardProps = {
  /** Matriz 6 linhas (de cima para baixo) x 7 colunas. Se omitida, mostra o tabuleiro vazio. */
  tabuleiro?: Tabuleiro;
  /** Se informada, cada coluna vira um botão selecionável. */
  aoSelecionarColuna?: (coluna: number) => void;
  /** Bloqueia a seleção (ex.: não é a vez do jogador). */
  desabilitado?: boolean;
  rotulo?: string;
};

export default function Board({
  tabuleiro = TABULEIRO_VAZIO,
  aoSelecionarColuna,
  desabilitado = false,
  rotulo = "Tabuleiro do Lig-4 com 7 colunas e 6 linhas",
}: BoardProps) {
  const colunas = Array.from({ length: COLUNAS }, (_, c) => c);
  const linhas = Array.from({ length: LINHAS }, (_, l) => l);

  return (
    <div className={styles.tabuleiro} role="group" aria-label={rotulo}>
      {colunas.map((c) => {
        const valores = linhas.map((l) => tabuleiro[l]?.[c] ?? 0);
        const livres = valores.filter((v) => v === 0).length;

        const celulas = (
          <span className={styles.celulas}>
            {valores.map((valor, l) => (
              <span key={l} className={styles.celula}>
                <Disc color={COR_POR_CELULA[valor]} />
              </span>
            ))}
          </span>
        );

        if (!aoSelecionarColuna) {
          return (
            <div key={c} className={styles.coluna}>
              {celulas}
            </div>
          );
        }

        const descricao =
          livres === 0
            ? "coluna cheia"
            : `${livres} ${livres === 1 ? "espaço livre" : "espaços livres"}`;

        return (
          <button
            key={c}
            type="button"
            className={`${styles.coluna} ${styles.interativa}`}
            disabled={desabilitado || livres === 0}
            aria-label={`Coluna ${c + 1}, ${descricao}`}
            onClick={() => aoSelecionarColuna(c)}
          >
            {celulas}
          </button>
        );
      })}
    </div>
  );
}
