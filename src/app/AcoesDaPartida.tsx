"use client";

import { useRouter } from "next/navigation";
import MatchActions from "@/components/MatchActions";
import { salvarJogadorDaSala } from "@/lib/identidade";
import { criarSala } from "@/lib/salas";

export default function AcoesDaPartida() {
  const router = useRouter();

  async function aoCriar(apelido: string) {
    const { sala, jogador } = await criarSala(apelido);
    salvarJogadorDaSala(sala.code, jogador.id);
    router.push(`/sala/${sala.code}`);
  }

  return <MatchActions aoCriar={aoCriar} />;
}
