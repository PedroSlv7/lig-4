// Sem login: o navegador guarda qual jogador ele é em cada sala.
const PREFIXO = "lig4:jogador:";

export function salvarJogadorDaSala(codigo: string, jogadorId: string): void {
  try {
    localStorage.setItem(PREFIXO + codigo.toUpperCase(), jogadorId);
  } catch {
    // Armazenamento indisponível (ex.: navegação privada restrita).
  }
}

export function lerJogadorDaSala(codigo: string): string | null {
  try {
    return localStorage.getItem(PREFIXO + codigo.toUpperCase());
  } catch {
    return null;
  }
}
