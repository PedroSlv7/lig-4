"use client";

import { useRouter } from "next/navigation";
import MatchActions from "@/components/MatchActions";
import { lerJogadorDaSala, salvarJogadorDaSala } from "@/lib/identidade";
import { criarSala, entrarNaSala, ErroEntradaSala } from "@/lib/salas";

export default function AcoesDaPartida() {
  const router = useRouter();

  async function aoCriar(apelido: string) {
    const { sala, jogador } = await criarSala(apelido);
    salvarJogadorDaSala(sala.code, jogador.id);
    router.push(`/sala/${sala.code}`);
  }

  async function aoEntrar(
    apelido: string,
    codigo: string,
  ): Promise<string | null> {
    try {
      const { sala, jogador } = await entrarNaSala(
        codigo,
        apelido,
        lerJogadorDaSala(codigo),
      );
      salvarJogadorDaSala(sala.code, jogador.id);
      router.push(`/sala/${sala.code}`);
      return null;
    } catch (erro) {
      if (erro instanceof ErroEntradaSala) return erro.message;
      throw erro;
    }
  }

  return <MatchActions aoCriar={aoCriar} aoEntrar={aoEntrar} />;
}
