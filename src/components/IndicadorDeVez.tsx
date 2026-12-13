import { COR_DO_JOGADOR } from "@/game";
import type { Jogador, Pontuacao, SlotJogador } from "@/types/multiplayer";
import Disc, { type DiscColor } from "./Disc";
import styles from "./IndicadorDeVez.module.css";

const DISCO: Record<SlotJogador, DiscColor> = { 1: "red", 2: "blue" };
const SLOTS: SlotJogador[] = [1, 2];

interface IndicadorDeVezProps {
  jogadores: Jogador[];
  vezDe: SlotJogador;
  emAndamento: boolean;
  vencedor: SlotJogador | null;
  empate: boolean;
  meuJogadorId: string | null;
  placar: Pontuacao[];
}

export default function IndicadorDeVez({
  jogadores,
  vezDe,
  emAndamento,
  vencedor,
  empate,
  meuJogadorId,
  placar,
}: IndicadorDeVezProps) {
  const meuSlot = jogadores.find((j) => j.id === meuJogadorId)?.slot ?? null;
  const nomeDaVez =
    jogadores.find((j) => j.slot === vezDe)?.nickname ?? `Jogador ${vezDe}`;

  let mensagem: string;
  if (vencedor !== null) {
    const nomeDoVencedor =
      jogadores.find((j) => j.slot === vencedor)?.nickname ??
      `Jogador ${vencedor}`;
    mensagem =
      meuSlot === vencedor
        ? "Você venceu a partida!"
        : `${nomeDoVencedor} (${COR_DO_JOGADOR[vencedor]}) venceu a partida.`;
  } else if (empate) {
    mensagem = "A partida terminou em empate. O tabuleiro está cheio.";
  } else if (!emAndamento) {
    mensagem = "A partida terminou.";
  } else if (meuSlot === vezDe) {
    mensagem = "É a sua vez! Escolha uma coluna.";
  } else if (meuSlot !== null) {
    mensagem = `Aguardando a jogada de ${nomeDaVez}…`;
  } else {
    mensagem = `Vez de ${nomeDaVez} (${COR_DO_JOGADOR[vezDe]}).`;
  }

  return (
    <section className={styles.indicador} aria-label="Jogadores e vez">
      <ul className={styles.jogadores}>
        {SLOTS.map((slot) => {
          const jogador = jogadores.find((j) => j.slot === slot);
          const ativo = emAndamento && slot === vezDe;
          const vitorias =
            placar.find((p) => p.player_id === jogador?.id)?.wins ?? 0;
          return (
            <li
              key={slot}
              className={`${styles.jogador} ${ativo ? styles.ativo : ""}`}
              aria-current={ativo ? "true" : undefined}
            >
              <span className={styles.peca}>
                <Disc color={DISCO[slot]} />
              </span>
              <span>
                <strong>{jogador ? jogador.nickname : "—"}</strong> (
                {COR_DO_JOGADOR[slot]})
                {jogador && jogador.id === meuJogadorId ? " — você" : ""}
                {ativo ? " · na vez" : ""}
                {vencedor === slot ? " · venceu" : ""}
                {" · " + vitorias + (vitorias === 1 ? " vitória" : " vitórias")}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.mensagem} role="status">
        {mensagem}
      </p>
    </section>
  );
}
