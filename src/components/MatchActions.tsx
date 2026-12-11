"use client";

import { useState, type FormEvent } from "react";
import styles from "./MatchActions.module.css";

const TAMANHO_CODIGO = 6;

export default function MatchActions() {
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState("");

  function aoCriarPartida() {
    setAviso("Criar partida será ligado ao Supabase nas próximas Issues.");
  }

  function aoEntrarNaPartida(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (codigo.length < TAMANHO_CODIGO) {
      setAviso(`Digite o código completo, com ${TAMANHO_CODIGO} caracteres.`);
      return;
    }
    setAviso("Entrar na partida será ligado ao Supabase nas próximas Issues.");
  }

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.primary} onClick={aoCriarPartida}>
        Criar nova partida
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
          <button type="submit" className={styles.secondary}>
            Entrar
          </button>
        </div>
      </form>

      <p className={styles.aviso} role="status">
        {aviso}
      </p>
    </div>
  );
}
