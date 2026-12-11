import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let instancia: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (instancia) return instancia;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !chave) {
    throw new Error(
      "Variáveis do Supabase ausentes. Copie .env.example para .env.local e preencha."
    );
  }

  instancia = createClient(url, chave);
  return instancia;
}
