// Ordenação pura de estados da partida, sem depender do Supabase nem do DOM,
// para poder ser testada isoladamente com Node.
import type { Partida } from "@/types/multiplayer";

// Compara dois estados da partida e devolve o mais recente, evitando que uma
// leitura atrasada sobrescreva uma jogada ou revanche mais nova.
export function escolherPartidaMaisRecente(
  atual: Partida | null,
  nova: Partida | null,
): Partida | null {
  if (!nova) return atual;
  if (!atual) return nova;
  if (atual.id !== nova.id) {
    const tempoNovo = Date.parse(nova.created_at);
    const tempoAtual = Date.parse(atual.created_at);
    if (
      !Number.isNaN(tempoNovo) &&
      !Number.isNaN(tempoAtual) &&
      tempoNovo !== tempoAtual
    ) {
      return tempoNovo > tempoAtual ? nova : atual;
    }
    if (nova.created_at !== atual.created_at) {
      return nova.created_at > atual.created_at ? nova : atual;
    }
    return nova.id > atual.id ? nova : atual;
  }
  return nova.move_count >= atual.move_count ? nova : atual;
}
