// Queda de peças, validação de jogadas e alternância de turnos. TypeScript
// puro: sem React, Next ou Supabase. Nenhuma função aqui altera o tabuleiro
// recebido.
import type {
  SlotJogador,
  StatusPartida,
  Tabuleiro,
} from "@/types/multiplayer";

export const COLUNAS = 7;
export const LINHAS = 6;

// O jogador 1 (vermelho) sempre começa; a vez alterna a cada jogada válida.
export const JOGADOR_INICIAL: SlotJogador = 1;

export const COR_DO_JOGADOR: Record<SlotJogador, string> = {
  1: "vermelho",
  2: "azul",
};

export function proximoJogador(jogador: SlotJogador): SlotJogador {
  return jogador === 1 ? 2 : 1;
}

export type MotivoJogadaInvalida =
  | "partida_encerrada"
  | "fora_da_vez"
  | "coluna_invalida"
  | "coluna_cheia";

export const MENSAGENS_JOGADA_INVALIDA: Record<MotivoJogadaInvalida, string> = {
  partida_encerrada: "A partida já terminou.",
  fora_da_vez: "Não é a sua vez.",
  coluna_invalida: "Escolha uma coluna de 1 a 7.",
  coluna_cheia: "Essa coluna está cheia.",
};

export interface EstadoDaPartida {
  tabuleiro: Tabuleiro;
  vezDe: SlotJogador;
  status: StatusPartida;
}

export type ResultadoJogada =
  | {
      valida: true;
      tabuleiro: Tabuleiro;
      linha: number;
      coluna: number;
      proximaVez: SlotJogador;
    }
  | { valida: false; motivo: MotivoJogadaInvalida };

function colunaExiste(coluna: number): boolean {
  return Number.isInteger(coluna) && coluna >= 0 && coluna < COLUNAS;
}

// Linha 0 é o topo e a linha 5 é a base. Devolve a posição vazia mais baixa
// da coluna, ou null se a coluna estiver cheia.
export function encontrarLinhaLivre(
  tabuleiro: Tabuleiro,
  coluna: number,
): number | null {
  if (!colunaExiste(coluna)) return null;
  for (let linha = LINHAS - 1; linha >= 0; linha--) {
    if (tabuleiro[linha]?.[coluna] === 0) return linha;
  }
  return null;
}

// Devolve o motivo da recusa ou null se a jogada é permitida.
export function validarJogada(
  estado: EstadoDaPartida,
  jogador: SlotJogador,
  coluna: number,
): MotivoJogadaInvalida | null {
  if (estado.status !== "in_progress") return "partida_encerrada";
  if (jogador !== estado.vezDe) return "fora_da_vez";
  if (!colunaExiste(coluna)) return "coluna_invalida";
  if (encontrarLinhaLivre(estado.tabuleiro, coluna) === null) {
    return "coluna_cheia";
  }
  return null;
}

// Valida e solta a peça na posição livre mais baixa da coluna (0 a 6). A peça
// recebe o valor do jogador e a vez passa para o outro (proximaVez).
// Em jogada inválida o tabuleiro original não muda e nenhum novo é criado.
export function jogar(
  estado: EstadoDaPartida,
  jogador: SlotJogador,
  coluna: number,
): ResultadoJogada {
  const motivo = validarJogada(estado, jogador, coluna);
  if (motivo) return { valida: false, motivo };

  const linha = encontrarLinhaLivre(estado.tabuleiro, coluna) as number;
  const tabuleiro = estado.tabuleiro.map((l) => [...l]);
  tabuleiro[linha][coluna] = jogador;

  return {
    valida: true,
    tabuleiro,
    linha,
    coluna,
    proximaVez: proximoJogador(jogador),
  };
}
