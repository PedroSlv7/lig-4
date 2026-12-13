import { getSupabase } from "@/lib/supabase/client";

export function observarPresenca(
  salaId: string,
  jogadorId: string,
  aoMudar: (jogadoresOnline: string[]) => void,
): () => void {
  const supabase = getSupabase();
  let ativo = true;

  const canal = supabase.channel(`presenca-${salaId}`, {
    config: { presence: { key: jogadorId } },
  });

  canal
    .on("presence", { event: "sync" }, () => {
      if (ativo) aoMudar(Object.keys(canal.presenceState()));
    })
    .subscribe((status) => {
      if (!ativo) return;
      if (status === "SUBSCRIBED") {
        void canal.track({ entrou_em: new Date().toISOString() });
      } else {
        aoMudar([]);
      }
    });

  return () => {
    ativo = false;
    void supabase.removeChannel(canal);
  };
}
