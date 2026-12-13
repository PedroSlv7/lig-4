import { getSupabase } from "@/lib/supabase/client";
import type { Pontuacao } from "@/types/multiplayer";

const TENTATIVAS_DE_SOMA = 5;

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

  const recarregar = () => {
    buscarPlacar(salaId)
      .then((placar) => {
        if (ativo) aoMudar(placar);
      })
      .catch(() => {});
  };

  const canal = supabase
    .channel(`placar-${salaId}`)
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
      if (status === "SUBSCRIBED") recarregar();
    });

  return () => {
    ativo = false;
    void supabase.removeChannel(canal);
  };
}
