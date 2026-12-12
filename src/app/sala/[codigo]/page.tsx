import { Suspense } from "react";
import TelaSala from "./TelaSala";
import styles from "./page.module.css";

async function ConteudoSala({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  return <TelaSala codigo={codigo.toUpperCase()} />;
}

export default function PaginaSala({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <p role="status">Carregando sala…</p>
        </main>
      }
    >
      <ConteudoSala params={params} />
    </Suspense>
  );
}
