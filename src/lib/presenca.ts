import { getSupabase } from "@/lib/supabase/client";
import { observarRede } from "@/lib/tempoReal";

export function observarPresenca(
  salaId: string,
  jogadorId: string,
  aoMudar: (jogadoresOnline: string[]) => void,
): () => void {
  const supabase = getSupabase();
  const nomeCanal = `presenca-${salaId}`;
  let ativo = true;
  let conectado = false;
  let canalAtual: ReturnType<typeof supabase.channel> | null = null;

  async function iniciar() {
    // Em remontagens rápidas (ex.: React Strict Mode), aguarda a remoção de um
    // canal anterior com o mesmo tópico para evitar encerrar a nova assinatura.
    const anterior = supabase
      .getChannels()
      .find((c) => c.topic === `realtime:${nomeCanal}`);
    if (anterior) {
      await supabase.removeChannel(anterior);
    }
    if (!ativo) return;

    const canal = supabase.channel(nomeCanal, {
      config: { presence: { key: jogadorId } },
    });
    canalAtual = canal;

    canal
      .on("presence", { event: "sync" }, () => {
        if (ativo) aoMudar(Object.keys(canal.presenceState()));
      })
      .subscribe((status) => {
        if (!ativo) return;
        if (status === "SUBSCRIBED") {
          conectado = true;
          void canal.track({ entrou_em: new Date().toISOString() });
        } else {
          conectado = false;
          aoMudar([]);
        }
      });
  }

  void iniciar();

  const pararDeObservarRede = observarRede({
    aoVoltar: () => {
      if (!ativo || !canalAtual) return;
      if (conectado) {
        void canalAtual.track({ entrou_em: new Date().toISOString() });
      }
    },
    aoPerder: () => {
      if (!ativo) return;
      conectado = false;
      aoMudar([]);
    },
  });

  return () => {
    ativo = false;
    conectado = false;
    pararDeObservarRede();
    if (canalAtual) {
      const canal = canalAtual;
      canalAtual = null;
      void supabase.removeChannel(canal);
    }
  };
}
