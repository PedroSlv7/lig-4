export type SlotJogador = 1 | 2;
export type Celula = 0 | SlotJogador;
export type Tabuleiro = Celula[][];

export type StatusSala = "waiting" | "playing" | "finished";
export type StatusPartida = "in_progress" | "won" | "draw";

export interface Sala {
  id: string;
  code: string;
  status: StatusSala;
  created_at: string;
}

export interface Jogador {
  id: string;
  room_id: string;
  slot: SlotJogador;
  nickname: string;
  created_at: string;
}

export interface Partida {
  id: string;
  room_id: string;
  board: Tabuleiro;
  current_turn: SlotJogador;
  status: StatusPartida;
  winner_slot: SlotJogador | null;
  move_count: number;
  created_at: string;
  updated_at: string;
}

export interface Pontuacao {
  player_id: string;
  room_id: string;
  wins: number;
}
