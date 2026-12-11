import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !chave) {
  console.error("ERRO: variáveis ausentes. Preencha o .env.local.");
  process.exit(1);
}

const supabase = createClient(url, chave);

for (const tabela of ["rooms", "players", "games", "scores"]) {
  const { error } = await supabase.from(tabela).select("*").limit(1);
  if (error) {
    console.error(`ERRO na tabela ${tabela}:`, error.message || error.code);
    console.error("Se a tabela não existe, execute a migração no SQL Editor do Supabase.");
    process.exit(1);
  }
  console.log(`OK tabela ${tabela}`);
}

const statusRealtime = await new Promise((resolve) => {
  const limite = setTimeout(() => resolve("TIMEOUT"), 10000);
  supabase.channel("teste-conexao").subscribe((s) => {
    if (["SUBSCRIBED", "CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(s)) {
      clearTimeout(limite);
      resolve(s);
    }
  });
});

await supabase.removeAllChannels();

if (statusRealtime !== "SUBSCRIBED") {
  console.error("ERRO no Realtime:", statusRealtime);
  process.exit(1);
}
console.log("OK Realtime conectado");
process.exit(0);
