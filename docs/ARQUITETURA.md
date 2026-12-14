# Arquitetura — Lig-4

## Stack
- Next.js 16 (App Router) com React 19 e TypeScript
- npm como gerenciador de pacotes
- ESLint (config do Next)
- Estilos com CSS global e CSS Modules (sem Tailwind)
- Multiplayer em tempo real com Supabase (Postgres + Realtime)

## Estrutura de pastas

    src/
      app/          rotas e páginas (App Router); junta as outras camadas
      components/   interface: tabuleiro, peças, telas
      game/         regras do jogo em TypeScript puro
      lib/          integração multiplayer (Supabase)
      types/        tipos compartilhados
    supabase/
      migrations/   SQL do banco (modelo de dados, RLS e Realtime)
    scripts/        utilitários (ex.: teste de conexão com o Supabase)
    docs/           documentação do projeto

## Regras de dependência
- `src/game` não importa React, Next nem Supabase. Assim as regras podem ser testadas isoladamente.
- `src/components` pode importar `src/game` e `src/types`, mas não acessa o Supabase diretamente.
- `src/lib` pode importar `src/game` e `src/types`.
- `src/app` junta interface, lógica e multiplayer.
- Alias de importação: `@/*` aponta para `src/*`.

## Decisões da Issue 01
1. App Router com diretório `src/`.
2. Lógica do jogo isolada da interface e do multiplayer.
3. Scripts: `dev`, `build`, `start`, `lint` e `typecheck` (`tsc --noEmit`).
4. Sem Tailwind, para manter o projeto simples.

## Decisões da Issue 02 — persistência e tempo real

### Solução escolhida
Supabase: Postgres para persistência e Realtime (`postgres_changes`) para sincronizar os dois jogadores. Sem backend próprio: o navegador fala direto com o Supabase pelo cliente `src/lib/supabase/client.ts`.

### Variáveis de ambiente
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (aceita anon key ou publishable key)

Ficam no `.env.local` (ignorado pelo Git). O repositório versiona apenas o `.env.example`, sem valores.

### Modelo de dados (`supabase/migrations/`)
- `rooms`: sala com `code` único de 6 caracteres e `status` (`waiting`, `playing`, `finished`).
- `players`: jogador da sala, com `slot` 1 ou 2 e `nickname`. `unique (room_id, slot)` garante no máximo dois jogadores por sala.
- `games`: partida com `board` (jsonb, 6x7), `current_turn`, `status` (`in_progress`, `won`, `draw`), `winner_slot` e `move_count`. Uma sala pode ter várias partidas (revanche).
- `scores`: vitórias por jogador na sala.

### Sincronização e turnos
- Cada cliente assina mudanças de `games` filtradas por `room_id` (e de `players`/`rooms` para entrada na sala).
- Uma jogada é um `UPDATE` em `games` (tabuleiro, `current_turn`, `move_count`).
- Controle de turno: o cliente só joga se `current_turn` for o seu `slot`.
- Evitar jogada dupla: o `UPDATE` inclui `where move_count = <valor lido>`; se nenhuma linha for alterada, a jogada é descartada e o cliente recarrega o estado.
- Identidade do jogador: o `id` do jogador fica guardado no navegador (sem login).

### Segurança (limitação conhecida)
Sem autenticação, as políticas de RLS liberam leitura, inserção e atualização para a chave anônima, e não há `delete`. As regras do jogo são validadas no cliente. Isso é suficiente para o escopo do trabalho, mas não impede um usuário malicioso de adulterar jogadas.

## Decisões da Issue 04 — criação de sala

### Criação (`src/lib/salas.ts`)
- `criarSala(apelido)` cria, em sequência: a sala (`waiting`), o jogador 1 (`slot` 1, peças vermelhas), a partida com o tabuleiro inicial (valor padrão do banco) e a linha de `scores` do criador.
- O código tem 6 caracteres de A–Z e 2–9, sem I, O, 0 e 1 (evita confusão ao digitar), gerados com `crypto.getRandomValues`. Se o código já existir (erro `23505` da restrição `unique`), tenta de novo, até 5 vezes.
- As inserções não são uma transação (o navegador fala direto com o Supabase). Se alguma falhar no meio, pode sobrar uma sala sem jogador; como não há `delete` no RLS, ela fica no banco, sem efeito para o jogo.
- Recuperação: `buscarSalaPorCodigo` e `buscarSalaPorId`.

### Identidade
`src/lib/identidade.ts` guarda no `localStorage` o `id` do jogador de cada sala, na chave `lig4:jogador:<CODIGO>`.

### Tela de espera
- Rota `/sala/[codigo]`: `page.tsx` (servidor) lê o `params` dentro de `<Suspense>`, exigência do Cache Components, e entrega o código para `TelaSala.tsx` (cliente), que carrega a sala e os jogadores.
- `observarJogadores` assina `INSERT` em `players` filtrado por `room_id` e recarrega a lista ao conectar, para não perder quem entrou entre a leitura e a assinatura.
- A sala continua em `waiting` até o jogador 2 entrar; a partida não começa antes disso. Registrar o jogador 2 e mudar a sala para `playing` fica para a Issue 05.
- `src/app/AcoesDaPartida.tsx` liga o `MatchActions` (que não acessa o Supabase) a `criarSala` e redireciona para a sala.

## Decisões da Issue 05 — entrada em sala

- `entrarNaSala(codigo, apelido, jogadorSalvoId)` em `src/lib/salas.ts` valida o código (6 caracteres), busca a sala, recusa sala completa ou fora de `waiting`, registra o jogador 2 (`slot` 2, peças azuis), cria a linha de `scores` e muda a sala para `playing`.
- Limite de dois jogadores: a checagem no cliente serve só para dar a mensagem; quem garante é `unique (room_id, slot)`. Se dois navegadores tentam ocupar o `slot` 2 ao mesmo tempo, um recebe o erro `23505`, convertido em "Esta sala já está completa."
- Erros esperados (código inválido, sala inexistente ou completa) usam `ErroEntradaSala`, com mensagem própria para o usuário. Qualquer outro erro vira uma mensagem genérica na interface.
- Se o navegador já é jogador da sala (id no `localStorage` presente na lista de jogadores), `entrarNaSala` devolve esse jogador sem criar outro. Assim o criador não vira jogador 2 ao digitar o próprio código.
- Dois caminhos de entrada: tela inicial (apelido + código, `MatchActions` ligado por `AcoesDaPartida`) e link `/sala/CODIGO` (formulário `EntrarNaSala` dentro de `TelaSala`, exibido quando o visitante não é jogador e a sala não está completa).
- Se a mudança da sala para `playing` falhar, o jogador continua dentro da sala (a falha é ignorada de propósito).
- Mesma limitação da Issue 04: as inserções não formam uma transação.

## Em aberto
- Implementar jogadas, regras e placar sobre esta base (Issues seguintes).

## Tabuleiro (Issue 06)

- `src/components/Board.tsx`: tabuleiro 7 colunas x 6 linhas (42 espaços), recebe `Tabuleiro` (matriz 6x7 de `0 | 1 | 2`); jogador 1 = vermelha, jogador 2 = azul.
- Com `aoSelecionarColuna`, cada coluna vira um botão (destaque no hover/foco, bloqueada se cheia ou `desabilitado`); sem ela, é só exibição.
- `BoardPreview` usa o `Board` com um exemplo estático na home.
- A queda da peça (gravidade) e as regras de vitória ficam para as próximas Issues.

## Queda de peças e validação de jogadas (Issue 07)

- `src/game/jogadas.ts` (TypeScript puro): `encontrarLinhaLivre` acha a posição vazia mais baixa da coluna (linha 0 = topo, linha 5 = base); `validarJogada` devolve o motivo da recusa ou `null`; `jogar` valida e devolve o novo tabuleiro, a linha e a coluna.
- Ordem das validações: partida encerrada, fora da vez, coluna inexistente, coluna cheia. Cada motivo tem uma mensagem em `MENSAGENS_JOGADA_INVALIDA`.
- As funções nunca alteram o tabuleiro recebido: em jogada inválida nada muda.
- Colunas numeradas de 0 a 6 no código (1 a 7 na interface).
- Teste das regras: `npm run testar:jogadas` (Node com `--experimental-strip-types`, sem dependências novas).
- Alternar `current_turn`, exibir a vez, gravar a jogada no Supabase e verificar vitória ou empate ficam para as próximas Issues.

## Alternância de turnos e identificação dos jogadores (Issue 08)

- `src/game/jogadas.ts`: `JOGADOR_INICIAL` (1, vermelho), `proximoJogador` e `COR_DO_JOGADOR`. `jogar` devolve `proximaVez` (o outro jogador) em jogada válida; em jogada recusada não há `proximaVez` e a vez não muda.
- O vermelho sempre começa: o padrão de `games.current_turn` é 1 (coberto por `npm run testar:jogadas`).
- Cada peça guarda o `slot` de quem jogou (1 = vermelho, 2 = azul), então toda jogada fica associada ao jogador.
- `src/lib/partidas.ts`: `buscarPartidaDaSala`, `registrarJogada` e `observarPartida`. O `UPDATE` de `games` só vale se `move_count`, `current_turn` e `status` ainda forem os lidos; se nenhuma linha for alterada, a jogada é descartada e a tela recarrega a partida. Isso impede jogada dupla mesmo com dois cliques ou dois dispositivos.
- `src/components/IndicadorDeVez.tsx`: mostra os dois jogadores com a cor, "você" e de quem é a vez (texto + destaque, não só cor).
- `TelaSala.tsx`: com os dois jogadores na sala, mostra indicador e tabuleiro. As colunas ficam bloqueadas fora da vez do jogador; quem não é jogador só acompanha.
- `observarPartida` é o mínimo para os dois navegadores verem a alternância. Reconexão e tratamento de conflitos ficam para a Issue 11; vitória e empate para as Issues 09 e 10.

## Detecção de vitória (Issue 09)

- `src/game/vitoria.ts` (TypeScript puro): `verificarVitoria(tabuleiro)` procura quatro peças consecutivas do mesmo jogador na horizontal, na vertical e nas duas diagonais. Devolve `{ vencedor, celulas }` (o jogador e as quatro posições da sequência) ou `null`. Não altera o tabuleiro recebido.
- Depois de cada jogada válida, `TelaSala` chama `verificarVitoria` no tabuleiro novo e passa o resultado a `registrarJogada`.
- `registrarJogada` grava `status = 'won'` e `winner_slot` na mesma atualização da jogada (o banco exige os dois juntos: `check ((status = 'won') = (winner_slot is not null))`). Sem vitória, grava `in_progress` e `winner_slot` nulo.
- Depois da vitória não entram novas jogadas: `jogar` recusa com `partida_encerrada`, as colunas do `Board` ficam bloqueadas e o `UPDATE` de `registrarJogada` só vale para partidas `in_progress`.
- `IndicadorDeVez` mostra quem venceu ("Você venceu a partida!" ou o apelido e a cor do vencedor) nos dois navegadores, via `observarPartida`.
- Teste das regras: `npm run testar:vitoria` (todas as posições possíveis nas quatro direções, sem falso positivo em 3 peças ou sequência quebrada, partidas reais e recusa de jogadas após a vitória).
- Destaque visual das quatro peças, placar (`scores`) e `rooms.status = 'finished'` ficam para as próximas Issues.

## Detecção de empate (Issue 10)

- `src/game/empate.ts` (TypeScript puro): `tabuleiroCheio(tabuleiro)` confere se as 42 casas estão ocupadas e `verificarEmpate(tabuleiro, vitoria)` só devolve `true` com o tabuleiro cheio **e** sem vitória. Se a última peça completa quatro em linha, a partida é vitória, mesmo com o tabuleiro cheio.
- Depois de cada jogada válida, `TelaSala` calcula `vitoria` e `empate` e passa os dois a `registrarJogada`, que grava `status = 'draw'` e `winner_slot` nulo na mesma atualização da jogada. O `check` do banco aceita, porque só exige `winner_slot` quando o status é `won`.
- Depois do empate não entram novas jogadas: `jogar` recusa com `partida_encerrada`, as colunas do `Board` ficam bloqueadas e o `UPDATE` de `registrarJogada` só vale para partidas `in_progress`.
- `IndicadorDeVez` mostra "A partida terminou em empate" nos dois navegadores, via `observarPartida`.
- Teste das regras: `npm run testar:empate` (tabuleiro cheio sem vencedor, uma casa vazia em qualquer posição, cheio com vencedor, partida real de 42 jogadas e recusa de jogadas após o empate).

## Sincronização em tempo real (Issue 11)

- Fonte da verdade: a linha da partida em `games`. Cada navegador lê a partida ao entrar e depois acompanha as mudanças por `observarPartida` (Realtime `postgres_changes` filtrado por `room_id`); nenhum estado do jogo existe só no cliente.
- Jogadas simultâneas: o `UPDATE` de `registrarJogada` só vale se `move_count`, `current_turn` e `status` ainda forem os lidos. O banco aceita uma jogada; a outra volta sem linha alterada, e a tela recarrega a partida real e avisa o jogador.
- Ordem: `maisRecente` (em `TelaSala`) descarta leituras atrasadas, comparando `move_count`.
- Reconexão (`observarPartida` e `src/lib/tempoReal.ts`): o cliente do Supabase reconecta e reassina o canal sozinho, e a cada `SUBSCRIBED` a partida é recarregada. Também é recarregada quando a rede volta (`online`) e quando a aba volta a ficar visível (no celular a conexão costuma cair com a tela apagada). Como reserva, a partida é consultada a cada 4 s enquanto o canal não estiver conectado.
- Falha ao gravar uma jogada: a resposta pode ter se perdido com a jogada já gravada, então `TelaSala` recarrega a partida e mostra o aviso.
- `StatusConexao` mostra "Conectando…", "Conectado" ou "Conexão perdida. Reconectando…" (texto e indicador, não só cor).
- Teste: `npm run testar:tempo-real` usa dois clientes no Supabase real (propagação da jogada, jogadas simultâneas, estado antigo recusado e recuperação após desconexão). Cria uma sala de teste; como não há `delete` no RLS, ela permanece no banco, sem efeito para o jogo.

## Encerramento e reinício de partida (Issue 12)

- O resultado (vitória ou empate) já aparece nos dois navegadores pelo `IndicadorDeVez`, via `observarPartida`.
- Quando a partida termina, os dois jogadores veem o botão "Jogar novamente" na `TelaSala`.
- `iniciarNovaPartida(salaId)` em `src/lib/partidas.ts` cria uma nova linha em `games`. Os valores padrão do banco entregam tabuleiro vazio, `current_turn = 1` (vermelho começa), `move_count = 0` e `status = 'in_progress'`. Se já existe uma partida em andamento na sala, devolve essa, sem criar outra.
- A sala continua com várias partidas (revanche), e `buscarPartidaDaSala` sempre pega a mais recente. Por isso o outro navegador passa a exibir a nova partida sozinho, e `maisRecente` na `TelaSala` troca de partida comparando `created_at`.
- Limitação: se os dois jogadores clicarem no mesmo instante, podem ser criadas duas partidas. As telas usam sempre a mais recente, então os dois acabam na mesma. Um índice único parcial em `games (room_id) where status = 'in_progress'` eliminaria o caso, mas exigiria uma nova migration.

## Placar de vitórias (Issue 13)

### Escopo de persistência
O placar é **por sala**. Não há login, então o jogador só existe dentro da sala (`players.room_id`), e não há como acumular um histórico entre salas diferentes. Cada jogador tem uma linha em `scores` (`player_id`, `room_id`, `wins`), criada com zero vitórias quando ele entra na sala. O placar sobrevive às revanches, pois elas acontecem na mesma sala com os mesmos jogadores, e fica gravado no banco, então recarregar a página não o perde.

### Regras de contagem
- `src/lib/placar.ts`: `buscarPlacar`, `somarVitoria` e `observarPlacar`.
- Só o jogador que fez a jogada vencedora soma a vitória, depois que `registrarJogada` confirma a partida como `won`.
- Uma partida não conta duas vezes: o `UPDATE` de `registrarJogada` só vale para partidas `in_progress`, então apenas uma jogada consegue encerrar a partida, e só o cliente dela recebe a resposta com `won`.
- Empate não chama `somarVitoria`, então o placar não muda.
- `somarVitoria` lê `wins` e grava `wins + 1` somente se o valor ainda for o lido (`.eq("wins", atual.wins)`), com até 5 tentativas. Assim gravações simultâneas não se sobrescrevem.

### Sincronização
`observarPlacar` assina `postgres_changes` de `scores` filtrado por `room_id` e recarrega o placar ao conectar e a cada mudança. O `IndicadorDeVez` mostra as vitórias de cada jogador ao lado do apelido.

### Limitação conhecida
A soma é feita pelo cliente, depois da jogada gravada. Se a rede cair exatamente entre as duas gravações, a partida fica como vencida e o placar não soma. A tela avisa o vencedor nesse caso. Uma trigger no banco resolveria, mas exigiria nova migration.

## Saída, desconexão e reconexão de jogadores (Issue 14)

### Detecção
- `src/lib/presenca.ts`: `observarPresenca(salaId, jogadorId, aoMudar)` usa o Presence do Supabase Realtime, sem tabela e sem migration. Cada jogador entra no canal `presenca-<salaId>` usando o próprio id como chave e avisa a lista de jogadores online a cada mudança.
- Quando o jogador fecha a aba, sai da página ou perde a conexão, o Realtime o remove da lista. Em queda abrupta (rede ou bateria), a remoção pode levar alguns segundos.

### Comportamento quando um jogador desconecta
- O outro jogador vê o aviso "<apelido> está desconectado. A partida fica em pausa até ele voltar." e o tabuleiro fica bloqueado.
- Nada é apagado ou encerrado: partida, tabuleiro, vez e placar continuam no banco. Não há tempo limite nem vitória por abandono (W.O.).
- O aviso só aparece quando o próprio jogador está online no canal. Se a queda for da conexão dele, quem avisa é o `StatusConexao`, e o aviso do oponente não aparece por engano.
- Enquanto a sala não tem os dois jogadores, vale a tela de espera, sem aviso de desconexão.

### Reconexão
- O id do jogador fica no `localStorage` (`lig4:jogador:<CODIGO>`). Ao abrir de novo o link da sala no mesmo navegador, `entrarNaSala` devolve o mesmo jogador, sem criar outro, e o `slot` continua o mesmo (`unique (room_id, slot)`).
- A partida é lida do banco ao reconectar (`observarPartida` e `maisRecente`), então o tabuleiro e a vez voltam como estavam e a partida não reinicia.
- Ao voltar, o jogador reaparece no canal e o aviso do oponente some sozinho.
- Nenhuma partida duplicada: `iniciarNovaPartida` só cria outra quando não há partida em andamento. "Jogar novamente" continua disponível com o oponente fora, e ao voltar ele vê a partida nova.

### Limitações conhecidas
- Sem login, o jogador só volta pelo mesmo navegador. Se limpar os dados do navegador ou trocar de aparelho, não recupera a vaga, e como os dois `slots` ficam ocupados, ninguém novo consegue entrar na sala.
- Se um jogador abandonar de vez, o outro pode voltar à tela inicial e criar uma nova sala. O aviso de desconexão é apenas informativo, e a sala antiga fica no banco, sem efeito para o jogo.

## Validação completa e correções (Issue 15)

### Falhas encontradas e corrigidas
- **Colisão de canais Realtime em remontagens rápidas (React Strict Mode)**: `observarJogadores`, `observarPartida` e `observarPlacar` usavam nomes fixos de canal, o que podia encerrar a assinatura recém-criada quando `removeChannel` assíncrono concluía após a remontagem. Cada assinatura `postgres_changes` passou a usar um identificador único por instância, e `observarPresenca` aguarda a remoção de um canal anterior com o mesmo tópico `presenca-<salaId>` antes de assinar novamente.
- **Sincronização do placar e da sala de espera após quedas de rede**: `TelaSala` passou a buscar o placar já no carregamento inicial, ao entrar pelo link direto e logo após `somarVitoria`. `observarJogadores` e `observarPlacar` ganharam recarregamento ao voltar a rede/aba (`observarRede`) e consulta periódica reserva enquanto desconectados.
- **Falso aviso de oponente desconectado durante queda local**: `oponenteDesconectado` agora exige `conexao === "conectado"` e `observarPresenca` limpa o estado online ao receber o evento `offline`.
- **Ordenação determinística de partidas e limpeza de avisos**: `escolherPartidaMaisRecente` (`src/lib/ordenacao.ts`) compara timestamps normalizados com desempate determinístico por `id` (alinhado ao `.order("id", { ascending: false })` em `buscarPartidaDaSala`), e avisos antigos de jogada são limpos quando uma nova jogada ou revanche chega.
- **Feedback visual de vitória e modo espectador**: o `Board` destaca as 4 peças da sequência vencedora sem esmaecer o tabuleiro inteiro fora da vez; visitantes que abrem uma sala já completa veem aviso de modo espectador.
- **Colar código e copiar link em rede local**: o campo de código na tela inicial aceita colar códigos com espaços/hífens (sem corte prematuro por `maxLength`), e `SalaEspera` inclui fallback de cópia para acessos HTTP em rede local (`http://192.168.x.x`), onde `navigator.clipboard` não está disponível.
- **Responsividade em telas menores**: ajustes para telas estreitas (`320px–480px`) e paisagem curta (`max-height: 560px`) em `MatchActions`, `EntrarNaSala`, `SalaEspera`, `IndicadorDeVez`, `Board` e `TelaSala` (quebra limpa de linha, centralização do tabuleiro, quebra de apelidos longos e redução de espaçamentos).

### Scripts de validação
- `npm run testar:fluxo` (`scripts/testar-fluxo-local.mjs`): valida localmente alternância de turnos, coluna cheia, vitórias nas quatro direções com células exatas, empate em 42 jogadas, vitória na última casa e `escolherPartidaMaisRecente`.
- `npm run testar:completo` (`scripts/testar-validacao-completa.mjs`): valida ponta a ponta contra o Supabase real com dois clientes independentes (criação e entrada em sala, bloqueio de 3º jogador, presença/desconexão/reconexão, turnos, vitórias vertical/horizontal/diagonais, placar sincronizado, empate em 42 jogadas e reinício).
