"use client";

import { useState } from "react";
import type { Jogador } from "@/types/multiplayer";
import Disc from "./Disc";
import styles from "./SalaEspera.module.css";

interface SalaEsperaProps {
  codigo: string;
  link: string;
  jogadores: Jogador[];
  meuJogadorId: string | null;
}

export default function SalaEspera({
  codigo,
  link,
  jogadores,
  meuJogadorId,
}: SalaEsperaProps) {
  const [aviso, setAviso] = useState("");

  const jogador1 = jogadores.find((j) => j.slot === 1);
  const jogador2 = jogadores.find((j) => j.slot === 2);
  const completa = Boolean(jogador1 && jogador2);
  const euSouJogador = jogadores.some((j) => j.id === meuJogadorId);

  let estado: string;
  if (euSouJogador) {
    estado = completa
      ? "Os dois jogadores estão na sala."
      : "Aguardando o segundo jogador entrar…";
  } else {
    estado = completa
      ? "Esta sala já está completa. Não é possível entrar."
      : "Informe seu apelido abaixo para entrar na sala.";
  }

  async function copiar(texto: string, descricao: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
      } else {
        // Fallback para acesso em rede local sem HTTPS (ex.: http://192.168.x.x).
        const area = document.createElement("textarea");
        area.value = texto;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const copiou = document.execCommand("copy");
        document.body.removeChild(area);
        if (!copiou) throw new Error("copy_failed");
      }
      setAviso(`${descricao} copiado.`);
    } catch {
      setAviso("Não foi possível copiar. Selecione e copie manualmente.");
    }
  }

  return (
    <section className={styles.sala} aria-labelledby="titulo-sala">
      <h2 id="titulo-sala" className={styles.titulo}>
        Sala de partida
      </h2>

      <p className={styles.rotulo}>Código da sala</p>
      <p className={styles.codigo}>{codigo}</p>

      <div className={styles.acoes}>
        <button
          type="button"
          className={styles.botao}
          onClick={() => copiar(codigo, "Código")}
        >
          Copiar código
        </button>
        <button
          type="button"
          className={styles.botao}
          onClick={() => copiar(link, "Link")}
        >
          Copiar link
        </button>
      </div>
      <p className={styles.link}>{link}</p>

      <ul className={styles.jogadores}>
        <li className={styles.jogador}>
          <span className={styles.peca}>
            <Disc color="red" />
          </span>
          <span>
            Jogador 1 (vermelho):{" "}
            <strong>{jogador1 ? jogador1.nickname : "—"}</strong>
            {jogador1 && jogador1.id === meuJogadorId ? " (você)" : ""}
          </span>
        </li>
        <li className={styles.jogador}>
          <span className={styles.peca}>
            <Disc color="blue" />
          </span>
          <span>
            Jogador 2 (azul):{" "}
            <strong>{jogador2 ? jogador2.nickname : "aguardando…"}</strong>
            {jogador2 && jogador2.id === meuJogadorId ? " (você)" : ""}
          </span>
        </li>
      </ul>

      <p className={styles.estado} role="status">
        {estado}
      </p>

      <p className={styles.aviso} role="status">
        {aviso}
      </p>
    </section>
  );
}
