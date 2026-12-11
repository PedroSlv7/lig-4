import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Lig-4</h1>
      <p className={styles.subtitle}>
        Jogo multiplayer em tempo real. Em construção.
      </p>
    </main>
  );
}
