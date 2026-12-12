import type { EstadoConexao } from "@/types/conexao";
import styles from "./StatusConexao.module.css";

const TEXTO: Record<EstadoConexao, string> = {
  conectando: "Conectando…",
  conectado: "Conectado",
  reconectando: "Conexão perdida. Reconectando…",
};

export default function StatusConexao({ estado }: { estado: EstadoConexao }) {
  return (
    <p role="status" className={`${styles.status} ${styles[estado]}`}>
      <span className={styles.ponto} aria-hidden="true" />
      {TEXTO[estado]}
    </p>
  );
}
