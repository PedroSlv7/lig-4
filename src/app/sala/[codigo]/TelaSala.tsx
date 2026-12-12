"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EntrarNaSala from "@/components/EntrarNaSala";
import SalaEspera from "@/components/SalaEspera";
import { lerJogadorDaSala, salvarJogadorDaSala } from "@/lib/identidade";
import {
  buscarJogadores,
  buscarSalaPorCodigo,
  entrarNaSala,
  ErroEntradaSala,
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

  // Devolve a mensagem de erro para o formulário, ou null se entrou.
  async function aoEntrar(apelido: string): Promise<string | null> {
    try {
      const { jogador } = await entrarNaSala(
        codigo,
        apelido,
        lerJogadorDaSala(codigo),
      );
      salvarJogadorDaSala(codigo, jogador.id);
      setMeuJogadorId(jogador.id);
      setJogadores(await buscarJogadores(jogador.room_id));
      return null;
    } catch (falha) {
      if (falha instanceof ErroEntradaSala) {
        // A sala pode ter completado enquanto a tela estava aberta.
        if (sala) {
          try {
            setJogadores(await buscarJogadores(sala.id));
          } catch {
            // Mantém a lista atual.
          }
        }
        return falha.message;
      }
      throw falha;
    }
  }

  const euSouJogador = jogadores.some((j) => j.id === meuJogadorId);
  const salaCompleta = jogadores.length >= 2;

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
        <>
          <SalaEspera
            codigo={sala.code}
            link={`${window.location.origin}/sala/${sala.code}`}
            jogadores={jogadores}
            meuJogadorId={meuJogadorId}
          />
          {!euSouJogador && !salaCompleta && (
            <EntrarNaSala aoEntrar={aoEntrar} />
          )}
        </>
      )}
    </main>
  );
}
