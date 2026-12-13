"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Board from "@/components/Board";
import EntrarNaSala from "@/components/EntrarNaSala";
import IndicadorDeVez from "@/components/IndicadorDeVez";
import SalaEspera from "@/components/SalaEspera";
import StatusConexao from "@/components/StatusConexao";
import {
  MENSAGENS_JOGADA_INVALIDA,
  jogar,
  verificarEmpate,
  verificarVitoria,
} from "@/game";
import { lerJogadorDaSala, salvarJogadorDaSala } from "@/lib/identidade";
import {
  buscarPartidaDaSala,
  iniciarNovaPartida,
  observarPartida,
  registrarJogada,
} from "@/lib/partidas";
import { observarPlacar, somarVitoria } from "@/lib/placar";
import { observarPresenca } from "@/lib/presenca";
import {
  buscarJogadores,
  buscarSalaPorCodigo,
  entrarNaSala,
  ErroEntradaSala,
  observarJogadores,
} from "@/lib/salas";
import type { EstadoConexao } from "@/types/conexao";
import type {
  Jogador,
  Partida,
  Pontuacao,
  Sala,
} from "@/types/multiplayer";
import styles from "./page.module.css";

// Evita que uma leitura atrasada sobrescreva um estado mais novo.
function maisRecente(atual: Partida | null, nova: Partida | null) {
  if (!nova) return atual;
  if (!atual) return nova;
  if (atual.id !== nova.id) {
    return nova.created_at > atual.created_at ? nova : atual;
  }
  return nova.move_count >= atual.move_count ? nova : atual;
}

export default function TelaSala({ codigo }: { codigo: string }) {
  const [sala, setSala] = useState<Sala | null>(null);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [partida, setPartida] = useState<Partida | null>(null);
  const [meuJogadorId, setMeuJogadorId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [avisoJogada, setAvisoJogada] = useState("");
  const [jogando, setJogando] = useState(false);
  const [conexao, setConexao] = useState<EstadoConexao>("conectando");
  const [reiniciando, setReiniciando] = useState(false);
  const [placar, setPlacar] = useState<Pontuacao[]>([]);
  const [online, setOnline] = useState<string[]>([]);

  useEffect(() => {
    let ativo = true;
    let pararDeObservar = () => {};
    let pararDeObservarPartida = () => {};
    let pararDeObservarPlacar = () => {};

    async function carregar() {
      try {
        const encontrada = await buscarSalaPorCodigo(codigo);
        if (!ativo) return;
        setMeuJogadorId(lerJogadorDaSala(codigo));

        if (!encontrada) {
          setCarregando(false);
          return;
        }

        const [lista, partidaInicial] = await Promise.all([
          buscarJogadores(encontrada.id),
          buscarPartidaDaSala(encontrada.id),
        ]);
        if (!ativo) return;
        setSala(encontrada);
        setJogadores(lista);
        setPartida(partidaInicial);
        setCarregando(false);

        pararDeObservar = observarJogadores(encontrada.id, (nova) => {
          if (ativo) setJogadores(nova);
        });
        pararDeObservarPlacar = observarPlacar(encontrada.id, (novo) => {
          if (ativo) setPlacar(novo);
        });
        pararDeObservarPartida = observarPartida(
          encontrada.id,
          (nova) => {
            if (ativo) setPartida((atual) => maisRecente(atual, nova));
          },
          (estado) => {
            if (ativo) setConexao(estado);
          },
        );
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
      pararDeObservarPartida();
      pararDeObservarPlacar();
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

  const meuJogador = jogadores.find((j) => j.id === meuJogadorId) ?? null;
  const euSouJogador = meuJogador !== null;
  const salaCompleta = jogadores.length >= 2;
  const emAndamento = partida?.status === "in_progress";
  const minhaVez = Boolean(
    meuJogador && partida && emAndamento && partida.current_turn === meuJogador.slot,
  );
  const oponente =
    jogadores.find((j) => meuJogador && j.slot !== meuJogador.slot) ?? null;
  const euOnline = meuJogador !== null && online.includes(meuJogador.id);
  const oponenteDesconectado = Boolean(
    salaCompleta && oponente && euOnline && !online.includes(oponente.id),
  );
  const salaId = sala?.id ?? null;
  const meuId = meuJogador?.id ?? null;

  useEffect(() => {
    if (!salaId || !meuId) return;
    return observarPresenca(salaId, meuId, setOnline);
  }, [salaId, meuId]);

  async function aoSelecionarColuna(coluna: number) {
    if (!partida || !meuJogador || jogando) return;

    const resultado = jogar(
      {
        tabuleiro: partida.board,
        vezDe: partida.current_turn,
        status: partida.status,
      },
      meuJogador.slot,
      coluna,
    );
    if (!resultado.valida) {
      setAvisoJogada(MENSAGENS_JOGADA_INVALIDA[resultado.motivo]);
      return;
    }

    // Depois de cada jogada válida, confere se alguém completou quatro em linha
    // ou se o tabuleiro encheu sem vencedor (empate).
    const vitoria = verificarVitoria(resultado.tabuleiro);
    const empate = verificarEmpate(resultado.tabuleiro, vitoria);

    setJogando(true);
    setAvisoJogada("");
    try {
      const atualizada = await registrarJogada(
        partida,
        resultado.tabuleiro,
        resultado.proximaVez,
        vitoria,
        empate,
      );
      if (atualizada) {
        setPartida((atual) => maisRecente(atual, atualizada));
        if (
          atualizada.status === "won" &&
          atualizada.winner_slot === meuJogador.slot
        ) {
          try {
            await somarVitoria(meuJogador.id);
          } catch {
            setAvisoJogada(
              "Você venceu, mas não foi possível atualizar o placar.",
            );
          }
        }
      } else {
        // Outra jogada chegou antes: recarrega o estado real da partida.
        setAvisoJogada(
          "A partida mudou antes da sua jogada. Confira o tabuleiro e tente de novo.",
        );
        const recarregada = await buscarPartidaDaSala(partida.room_id);
        setPartida((atual) => maisRecente(atual, recarregada));
      }
    } catch {
      setAvisoJogada(
        "Não foi possível registrar a jogada. Confira a conexão e tente de novo.",
      );
      // A resposta pode ter se perdido com a jogada já gravada: confere o estado real.
      try {
        const recarregada = await buscarPartidaDaSala(partida.room_id);
        setPartida((atual) => maisRecente(atual, recarregada));
      } catch {
        // Sem rede: a reconexão recarrega a partida.
      }
    } finally {
      setJogando(false);
    }
  }

  async function aoJogarNovamente() {
    if (!partida || !euSouJogador || reiniciando) return;
    setReiniciando(true);
    setAvisoJogada("");
    try {
      const nova = await iniciarNovaPartida(partida.room_id);
      setPartida((atual) => maisRecente(atual, nova));
    } catch {
      setAvisoJogada("Não foi possível iniciar uma nova partida. Tente de novo.");
    } finally {
      setReiniciando(false);
    }
  }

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

      {sala && <StatusConexao estado={conexao} />}

      {sala && !(partida && salaCompleta) && (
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

      {sala && partida && salaCompleta && (
        <>
          <IndicadorDeVez
            jogadores={jogadores}
            vezDe={partida.current_turn}
            emAndamento={emAndamento}
            vencedor={partida.status === "won" ? partida.winner_slot : null}
            empate={partida.status === "draw"}
            meuJogadorId={meuJogadorId}
            placar={placar}
          />
          {oponenteDesconectado && (
            <p role="status" className={styles.aviso}>
              {oponente?.nickname} está desconectado. A partida fica em pausa
              até ele voltar.
            </p>
          )}
          <Board
            tabuleiro={partida.board}
            aoSelecionarColuna={euSouJogador ? aoSelecionarColuna : undefined}
            desabilitado={!minhaVez || jogando || oponenteDesconectado}
          />
          {euSouJogador && partida.status !== "in_progress" && (
            <button
              type="button"
              className={styles.novaPartida}
              onClick={aoJogarNovamente}
              disabled={reiniciando}
            >
              {reiniciando ? "Iniciando…" : "Jogar novamente"}
            </button>
          )}
          {avisoJogada && <p role="alert">{avisoJogada}</p>}
        </>
      )}
    </main>
  );
}
