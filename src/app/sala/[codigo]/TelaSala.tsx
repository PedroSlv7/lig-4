"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SalaEspera from "@/components/SalaEspera";
import { lerJogadorDaSala } from "@/lib/identidade";
import {
  buscarJogadores,
  buscarSalaPorCodigo,
  observarJogadores,
} from "@/lib/salas";
import type { Jogador, Sala } from "@/types/multiplayer";
import styles from "./page.module.css";

export default function TelaSala({ codigo }: { codigo: string }) {
  const [sala, setSala] = useState<Sala | null>(null);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [meuJogadorId, setMeuJogadorId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    let pararDeObservar = () => {};

    async function carregar() {
      try {
        const encontrada = await buscarSalaPorCodigo(codigo);
        if (!ativo) return;
        setMeuJogadorId(lerJogadorDaSala(codigo));

        if (!encontrada) {
          setCarregando(false);
          return;
        }

        const lista = await buscarJogadores(encontrada.id);
        if (!ativo) return;
        setSala(encontrada);
        setJogadores(lista);
        setCarregando(false);

        pararDeObservar = observarJogadores(encontrada.id, (nova) => {
          if (ativo) setJogadores(nova);
        });
      } catch {
        if (!ativo) return;
        setErro("Não foi possível carregar a sala. Tente novamente.");
        setCarregando(false);
      }
    }

    void carregar();

    return () => {
      ativo = false;
      pararDeObservar();
    };
  }, [codigo]);

  return (
    <main className={styles.page}>
      <Link href="/" className={styles.voltar}>
        ← Voltar ao início
      </Link>

      {carregando && <p role="status">Carregando sala…</p>}

      {!carregando && erro && <p role="alert">{erro}</p>}

      {!carregando && !erro && !sala && (
        <p role="alert">Sala {codigo} não encontrada. Confira o código.</p>
      )}

      {sala && (
        <SalaEspera
          codigo={sala.code}
          link={`${window.location.origin}/sala/${sala.code}`}
          jogadores={jogadores}
          meuJogadorId={meuJogadorId}
        />
      )}
    </main>
  );
}
