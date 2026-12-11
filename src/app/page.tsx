import BoardPreview from "@/components/BoardPreview";
import Disc from "@/components/Disc";
import MatchActions from "@/components/MatchActions";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoDisc}>
            <Disc color="red" />
          </span>
          <h1 className={styles.title}>Lig-4</h1>
          <span className={styles.logoDisc}>
            <Disc color="blue" />
          </span>
        </div>
        <p className={styles.tagline}>
          Jogo multiplayer em tempo real: dois jogadores, dois dispositivos.
        </p>
      </header>

      <div className={styles.content}>
        <div className={styles.side}>
          <section className={styles.card} aria-labelledby="titulo-partida">
            <h2 id="titulo-partida" className={styles.sectionTitle}>
              Jogar
            </h2>
            <MatchActions />
          </section>

          <section className={styles.card} aria-labelledby="titulo-regras">
            <h2 id="titulo-regras" className={styles.sectionTitle}>
              Como jogar
            </h2>
            <ol className={styles.steps}>
              <li>Um jogador cria a partida e compartilha o código.</li>
              <li>O outro jogador entra com o código, em outro dispositivo.</li>
              <li>Os jogadores se alternam, soltando uma peça por vez em uma coluna.</li>
              <li>
                Vence quem alinhar quatro peças da mesma cor na horizontal,
                vertical ou diagonal.
              </li>
            </ol>
          </section>
        </div>

        <div className={styles.boardArea}>
          <BoardPreview />
          <ul className={styles.legend}>
            <li>
              <span className={styles.legendDisc}>
                <Disc color="red" />
              </span>
              Vermelhas
            </li>
            <li>
              <span className={styles.legendDisc}>
                <Disc color="blue" />
              </span>
              Azuis
            </li>
          </ul>
        </div>
      </div>
    </main>
  );
}
