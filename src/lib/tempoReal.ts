// Apoio à reconexão do tempo real. Não acessa o Supabase: só escuta o
// navegador.

// Enquanto o canal não estiver conectado, a partida é consultada nesse intervalo.
export const INTERVALO_CONSULTA_MS = 4000;

interface EventosDeRede {
  aoVoltar: () => void;
  aoPerder: () => void;
}

// Avisa quando o aparelho perde a rede, volta a ter rede ou a aba volta a ficar
// visível (no celular, a conexão costuma cair com a tela apagada).
// Devolve a função que remove os ouvintes.
export function observarRede({ aoVoltar, aoPerder }: EventosDeRede): () => void {
  const aoFicarVisivel = () => {
    if (document.visibilityState === "visible") aoVoltar();
  };

  window.addEventListener("online", aoVoltar);
  window.addEventListener("offline", aoPerder);
  document.addEventListener("visibilitychange", aoFicarVisivel);

  return () => {
    window.removeEventListener("online", aoVoltar);
    window.removeEventListener("offline", aoPerder);
    document.removeEventListener("visibilitychange", aoFicarVisivel);
  };
}
