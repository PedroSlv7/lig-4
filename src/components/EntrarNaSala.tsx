"use client";

import { useState, type FormEvent } from "react";
import styles from "./EntrarNaSala.module.css";

const TAMANHO_MAXIMO_APELIDO = 20;

interface EntrarNaSalaProps {
  // Devolve a mensagem de erro para mostrar, ou null quando a entrada deu certo.
  aoEntrar: (apelido: string) => Promise<string | null>;
}

export default function EntrarNaSala({ aoEntrar }: EntrarNaSalaProps) {
  const [apelido, setApelido] = useState("");
  const [aviso, setAviso] = useState("");
  const [entrando, setEntrando] = useState(false);

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (apelido.trim().length === 0) {
      setAviso("Digite seu apelido para entrar na sala.");
      return;
    }

    setAviso("");
    setEntrando(true);
    try {
      const mensagem = await aoEntrar(apelido.trim());
      if (mensagem) setAviso(mensagem);
    } catch {
      setAviso("Não foi possível entrar na sala. Tente novamente.");
    } finally {
      setEntrando(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={aoEnviar}>
      <h2 className={styles.titulo}>Entrar como Jogador 2 (azul)</h2>
      <label htmlFor="apelido-entrada" className={styles.label}>
        Seu apelido
      </label>
      <div className={styles.row}>
        <input
          id="apelido-entrada"
          className={styles.input}
          value={apelido}
          onChange={(e) => setApelido(e.target.value)}
          placeholder="Como quer ser chamado"
          autoComplete="off"
          maxLength={TAMANHO_MAXIMO_APELIDO}
        />
        <button type="submit" className={styles.botao} disabled={entrando}>
          {entrando ? "Entrando…" : "Entrar na sala"}
        </button>
      </div>
      <p className={styles.aviso} role="status">
        {aviso}
      </p>
    </form>
  );
}
