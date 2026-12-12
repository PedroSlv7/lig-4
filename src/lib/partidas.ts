import type { Vitoria } from "@/game/vitoria";
import { getSupabase } from "@/lib/supabase/client";
import type { Partida, SlotJogador, Tabuleiro } from "@/types/multiplayer";

function lancarErro(contexto: string, erro: { message: string }): never {
  throw new Error(`${contexto}: ${erro.message}`);
}

// Partida mais recente da sala (uma sala pode ter várias, por causa da revanche).
export async function buscarPartidaDaSala(
  salaId: string,
): Promise<Partida | null> {
  const { data, error } = await getSupabase()
    .from("games")
    .select()
    .eq("room_id", salaId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) lancarErro("Não foi possível buscar a partida", error);
  return data as Partida | null;
}

// Grava a jogada e passa a vez. Se o tabuleiro ficou cheio sem vencedor
// (empate), grava status "draw" e winner_slot nulo. Se a jogada completou quatro em linha
// (vitoria), grava também status "won" e o vencedor (winner_slot), na mesma
// atualização: o banco exige os dois juntos. O UPDATE só vale se a partida
// ainda estiver como o cliente a leu (move_count, current_turn e status). Se
// outra jogada chegou antes, nenhuma linha é alterada e a função devolve null.
export async function registrarJogada(
  partida: Partida,
  tabuleiro: Tabuleiro,
  proximaVez: SlotJogador,
  vitoria: Vitoria | null = null,
  empate = false,
): Promise<Partida | null> {
  const { data, error } = await getSupabase()
    .from("games")
    .update({
      board: tabuleiro,
      current_turn: proximaVez,
      move_count: partida.move_count + 1,
      status: vitoria ? "won" : empate ? "draw" : "in_progress",
      winner_slot: vitoria ? vitoria.vencedor : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", partida.id)
    .eq("move_count", partida.move_count)
    .eq("current_turn", partida.current_turn)
    .eq("status", "in_progress")
    .select()
    .maybeSingle();
  if (error) lancarErro("Não foi possível registrar a jogada", error);
  return data as Partida | null;
}

// Avisa a cada mudança da partida da sala. Devolve a função que cancela a
// assinatura. Ao conectar, recarrega para não perder jogadas feitas entre a
// primeira leitura e a assinatura.
export function observarPartida(
  salaId: string,
  aoMudar: (partida: Partida | null) => void,
): () => void {
  const supabase = getSupabase();

  const recarregar = () => {
    buscarPartidaDaSala(salaId)
      .then(aoMudar)
      .catch(() => {
        // Falha pontual de rede: a próxima mudança recarrega a partida.
      });
  };

  const canal = supabase
    .channel(`partida-${salaId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "games",
        filter: `room_id=eq.${salaId}`,
      },
      recarregar,
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") recarregar();
    });

  return () => {
    void supabase.removeChannel(canal);
  };
}
