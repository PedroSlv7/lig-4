"use client";

import { useState, type FormEvent } from "react";
import styles from "./MatchActions.module.css";

const TAMANHO_CODIGO = 6;
const TAMANHO_MAXIMO_APELIDO = 20;

interface MatchActionsProps {
  aoCriar: (apelido: string) => Promise<void>;
  // Devolve a mensagem de erro para mostrar, ou null quando a entrada deu certo.
  aoEntrar: (apelido: string, codigo: string) => Promise<string | null>;
}

export default function MatchActions({ aoCriar, aoEntrar }: MatchActionsProps) {
  const [apelido, setApelido] = useState("");
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState("");
  const [criando, setCriando] = useState(false);
  const [entrando, setEntrando] = useState(false);

  async function aoCriarPartida() {
    if (apelido.trim().length === 0) {
      setAviso("Digite seu apelido para criar a partida.");
      return;
    }

    setAviso("");
    setCriando(true);
    try {
      await aoCriar(apelido.trim());
    } catch {
      setAviso("Não foi possível criar a partida. Tente novamente.");
      setCriando(false);
    }
  }

  async function aoEntrarNaPartida(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (apelido.trim().length === 0) {
      setAviso("Digite seu apelido para entrar na partida.");
      return;
    }
    if (codigo.length < TAMANHO_CODIGO) {
      setAviso(`Digite o código completo, com ${TAMANHO_CODIGO} caracteres.`);
      return;
    }

    setAviso("");
    setEntrando(true);
    try {
      const mensagem = await aoEntrar(apelido.trim(), codigo);
      if (mensagem) {
        setAviso(mensagem);
        setEntrando(false);
      }
    } catch {
      setAviso("Não foi possível entrar na partida. Tente novamente.");
      setEntrando(false);
    }
  }

  const ocupado = criando || entrando;

  return (
    <div className={styles.wrap}>
      <div className={styles.form}>
        <label htmlFor="apelido-jogador" className={styles.label}>
          Seu apelido
        </label>
        <input
          id="apelido-jogador"
          className={`${styles.input} ${styles.apelido}`}
          value={apelido}
          onChange={(e) => setApelido(e.target.value)}
          placeholder="Como quer ser chamado"
          autoComplete="off"
          maxLength={TAMANHO_MAXIMO_APELIDO}
        />
      </div>

      <button
        type="button"
        className={styles.primary}
        onClick={aoCriarPartida}
        disabled={ocupado}
      >
        {criando ? "Criando…" : "Criar nova partida"}
      </button>

      <p className={styles.divider}>ou</p>

      <form className={styles.form} onSubmit={aoEntrarNaPartida}>
        <label htmlFor="codigo-partida" className={styles.label}>
          Código da partida
        </label>
        <div className={styles.row}>
          <input
            id="codigo-partida"
            className={styles.input}
            value={codigo}
            onChange={(e) =>
              setCodigo(
                e.target.value
                  .replace(/[^a-zA-Z0-9]/g, "")
                  .toUpperCase()
                  .slice(0, TAMANHO_CODIGO),
              )
            }
            placeholder="ABC123"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={TAMANHO_CODIGO}
          />
          <button type="submit" className={styles.secondary} disabled={ocupado}>
            {entrando ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </form>

      <p className={styles.aviso} role="status">
        {aviso}
      </p>
    </div>
  );
}
