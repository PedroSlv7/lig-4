import { getSupabase } from "@/lib/supabase/client";
import { INTERVALO_CONSULTA_MS, observarRede } from "@/lib/tempoReal";
import type { Pontuacao } from "@/types/multiplayer";

const TENTATIVAS_DE_SOMA = 5;
let contadorCanalPlacar = 0;

function lancarErro(contexto: string, erro: { message: string }): never {
  throw new Error(`${contexto}: ${erro.message}`);
}

export async function buscarPlacar(salaId: string): Promise<Pontuacao[]> {
  const { data, error } = await getSupabase()
    .from("scores")
    .select()
    .eq("room_id", salaId);
  if (error) lancarErro("Não foi possível buscar o placar", error);
  return (data ?? []) as Pontuacao[];
}

export async function somarVitoria(jogadorId: string): Promise<void> {
  const supabase = getSupabase();

  for (let tentativa = 0; tentativa < TENTATIVAS_DE_SOMA; tentativa++) {
    const { data: atual, error } = await supabase
      .from("scores")
      .select("wins")
      .eq("player_id", jogadorId)
      .single();
    if (error) lancarErro("Não foi possível ler o placar", error);

    const { data, error: erroAtualizacao } = await supabase
      .from("scores")
      .update({ wins: atual.wins + 1 })
      .eq("player_id", jogadorId)
      .eq("wins", atual.wins)
      .select();
    if (erroAtualizacao) {
      lancarErro("Não foi possível atualizar o placar", erroAtualizacao);
    }
    if (data && data.length > 0) return;
  }

  throw new Error("Não foi possível atualizar o placar. Tente novamente.");
}

export function observarPlacar(
  salaId: string,
  aoMudar: (placar: Pontuacao[]) => void,
): () => void {
  const supabase = getSupabase();
  let ativo = true;
  let conectado = false;

  const recarregar = () => {
    buscarPlacar(salaId)
      .then((placar) => {
        if (ativo) aoMudar(placar);
      })
      .catch(() => {});
  };

  const canal = supabase
    .channel(`placar-${salaId}-${++contadorCanalPlacar}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "scores",
        filter: `room_id=eq.${salaId}`,
      },
      recarregar,
    )
    .subscribe((status) => {
      if (!ativo) return;
      if (status === "SUBSCRIBED") {
        conectado = true;
        recarregar();
      } else {
        conectado = false;
      }
    });

  const pararDeObservarRede = observarRede({
    aoVoltar: () => {
      if (ativo) recarregar();
    },
    aoPerder: () => {
      conectado = false;
    },
  });

  const consulta = setInterval(() => {
    if (!conectado) recarregar();
  }, INTERVALO_CONSULTA_MS);

  return () => {
    ativo = false;
    clearInterval(consulta);
    pararDeObservarRede();
    void supabase.removeChannel(canal);
  };
}
