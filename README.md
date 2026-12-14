# Lig-4

Jogo **Lig-4 (Connect Four)** multiplayer online em tempo real para dois jogadores em dispositivos diferentes, desenvolvido como Projeto 3 da disciplina **Desenvolvimento de Aplicações Web III (DAW III)** no **IFPB**.

---

## Objetivo

Permitir que duas pessoas joguem Lig-4 simultaneamente pelo navegador, em dispositivos ou abas separadas, sem necessidade de cadastro ou login. A aplicação sincroniza jogadas, turnos, placar, revanches e status de presença em tempo real usando Next.js e Supabase.

---

## Funcionalidades

- **Salas privadas com código e link:** geração automática de código único de 6 caracteres (alfabeto sem caracteres ambíguos como `I`, `O`, `0` e `1`) e link direto `/sala/<CODIGO>` com botões para copiar código ou link (incluindo fallback para HTTP em rede local).
- **Entrada controlada e modo espectador:** limite de 2 jogadores por sala garantido no banco de dados. Visitantes que abrirem o link de uma sala já completa acompanham a partida em modo espectador.
- **Identificação sem login:** cada jogador informa apenas um apelido (até 20 caracteres); a identidade na sala é preservada no `localStorage` do navegador.
- **Tabuleiro 7×6 com gravidade e validação:** peças caem até a posição livre mais baixa da coluna, com validação de partida encerrada, turno, coluna válida e coluna cheia.
- **Turnos em tempo real e proteção contra conflitos:** o Jogador 1 (peças vermelhas) inicia e os turnos alternam com o Jogador 2 (peças azuis). Atualizações otimistas (`move_count`) impedem jogadas duplas ou simultâneas inválidas.
- **Detecção de vitória e empate:** identifica automaticamente 4 peças consecutivas na horizontal, vertical ou nas duas diagonais (destacando a sequência vencedora no tabuleiro), bem como empate quando todas as 42 casas são preenchidas sem vencedor.
- **Placar por sala e revanche:** contabiliza vitórias de cada jogador na sala em tempo real (empates não alteram o placar) e permite iniciar novas partidas (**Jogar novamente**) preservando o placar.
- **Presença, desconexão e reconexão:** exibe o status de conexão (`Conectando…`, `Conectado`, `Conexão perdida. Reconectando…`), pausa a partida com aviso se o oponente desconectar e retoma exatamente de onde parou quando ele volta pelo mesmo navegador.
- **Interface responsiva:** layout adaptado para desktop e telas menores (celulares em retrato e paisagem).

---

## Tecnologias utilizadas

- **Next.js 16** (App Router, `cacheComponents` e `partialPrefetching`)
- **React 19**
- **TypeScript 5**
- **CSS Global e CSS Modules** (sem frameworks utilitários de CSS)
- **Supabase** (`@supabase/supabase-js`):
  - **PostgreSQL** para persistência de salas, jogadores, partidas e placares
  - **Row Level Security (RLS)** para controle de acesso via chave pública
  - **Supabase Realtime** (`postgres_changes` e `Presence`) para sincronização em tempo real e detecção de jogadores online
- **ESLint 10** (`eslint-config-next`) para linting
- **Node.js + npm** para execução, build e scripts automatizados de validação

---

## Arquitetura geral

A aplicação usa o modelo **frontend + BaaS (Supabase)**, sem servidor backend próprio: o navegador se comunica diretamente com o PostgreSQL e o Realtime do Supabase através de `src/lib/supabase/client.ts`.

### Estrutura de diretórios

```text
.
├── docs/
│   └── ARQUITETURA.md            # Decisões técnicas detalhadas por issue
├── scripts/                      # Scripts de teste local e de integração
├── src/
│   ├── app/                      # Rotas e páginas do Next.js (App Router)
│   │   ├── page.tsx              # Página inicial (criar ou entrar em sala)
│   │   └── sala/[codigo]/        # Tela da sala (espera, jogo, placar e revanche)
│   ├── components/               # Componentes de UI (tabuleiro, peças, formulários, indicadores)
│   ├── game/                     # Regras puras do Lig-4 (jogadas, vitória, empate)
│   ├── lib/                      # Integração com Supabase, Realtime, presença e localStorage
│   └── types/                    # Tipos TypeScript compartilhados
└── supabase/
    └── migrations/
        └── 20261211000000_modelo_inicial.sql  # Esquema SQL, índices, RLS e publicação Realtime
```

### Separação de camadas

- `src/game/`: lógica do jogo em TypeScript puro, sem importar React, Next.js ou Supabase, permitindo testes isolados.
- `src/components/`: componentes visuais que podem consumir `src/game` e `src/types`, mas não acessam o Supabase diretamente.
- `src/lib/`: persistência, sincronização em tempo real (`postgres_changes`), presença (`Presence`), controle de identidade local e ordenação de estado.
- `src/app/`: páginas e integração entre interface, regras do jogo e camada multiplayer.

### Modelo de dados (PostgreSQL)

- `rooms`: salas com código único de 6 caracteres e status (`waiting`, `playing`, `finished`).
- `players`: jogadores vinculados à sala com `slot` (`1` ou `2`) e `nickname`, com restrição `unique (room_id, slot)`.
- `games`: partidas da sala com `board` (`jsonb` 6×7), `current_turn`, `status` (`in_progress`, `won`, `draw`), `winner_slot` e `move_count`.
- `scores`: contagem de vitórias (`wins`) por jogador dentro da sala.

Para o histórico completo de decisões arquiteturais e limitações técnicas, consulte [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

---

## Pré-requisitos

- **Node.js 20.9+** para executar a aplicação Next.js (**recomendado Node.js 22.6+** para executar os scripts de teste que utilizam `--experimental-strip-types` e `--env-file`)
- **npm**
- Uma conta e um projeto no [Supabase](https://supabase.com/)

---

## Instalação e execução local

### 1. Clonar o repositório e instalar dependências

```bash
git clone https://github.com/PedroSlv7/lig-4.git
cd lig-4
npm install
```

### 2. Configurar o banco de dados no Supabase

1. Crie um novo projeto no painel do Supabase.
2. Acesse **SQL Editor** no menu lateral.
3. Copie e execute o conteúdo do arquivo [`supabase/migrations/20261211000000_modelo_inicial.sql`](supabase/migrations/20261211000000_modelo_inicial.sql).

Essa migração cria as tabelas (`rooms`, `players`, `games`, `scores`), os índices, as políticas de RLS e registra as tabelas na publicação `supabase_realtime`.

### 3. Configurar variáveis de ambiente

Copie o arquivo de exemplo para `.env.local`:

```bash
# Linux / macOS
cp .env.example .env.local

# Windows (PowerShell)
Copy-Item .env.example .env.local
```

Preencha `.env.local` com os dados do seu projeto Supabase (detalhes na seção [Variáveis de ambiente](#variáveis-de-ambiente)).

### 4. (Opcional) Verificar a conexão com o Supabase

```bash
npm run testar:supabase
```

O script verifica o acesso às 4 tabelas e a conexão com o Supabase Realtime.

### 5. Executar o servidor de desenvolvimento

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

### Build de produção

```bash
npm run build
npm run start
```

> **Dica para testar em dois dispositivos na mesma rede Wi-Fi:** execute `npx next dev -H 0.0.0.0` e acesse `http://<IP-DA-SUA-MAQUINA>:3000` pelo celular ou outro computador.

---

## Variáveis de ambiente

As variáveis abaixo são obrigatórias e devem ser definidas em `.env.local`:

| Variável | Obrigatória | Descrição | Onde obter no Supabase |
| --- | :---: | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | URL do projeto Supabase | **Project Settings > API** (Project URL) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sim | Chave pública do cliente (`publishable key` ou `anon key`) | **Project Settings > API / API Keys** |

Exemplo de estrutura do `.env.local` (valores ilustrativos):

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publica-anon-ou-publishable
```

### Boas práticas de segurança

- **Nunca versione arquivos `.env` ou `.env.local`.** O `.gitignore` já ignora `.env*` e mantém apenas o modelo [`.env.example`](.env.example) no repositório.
- **Nunca utilize `service_role` ou chaves secretas** nessas variáveis: por usarem o prefixo `NEXT_PUBLIC_`, elas são expostas ao navegador. Utilize exclusivamente a `publishable key` ou `anon key`.
- Os scripts `testar:supabase`, `testar:tempo-real` e `testar:completo` carregam as variáveis especificamente de `.env.local` (`--env-file=.env.local`).

---

## Como criar e entrar em uma sala

### Criar uma sala (Jogador 1 — peças vermelhas)

1. Na tela inicial, preencha o campo **Seu apelido** (até 20 caracteres).
2. Clique em **Criar nova partida**.
3. Você será redirecionado para a tela de espera da sala (`/sala/<CODIGO>`).
4. Clique em **Copiar código** (6 caracteres) ou **Copiar link** e envie para o outro jogador.

### Entrar em uma sala (Jogador 2 — peças azuis)

Há duas formas de entrar:

- **Pelo código (na tela inicial):**
  1. Informe **Seu apelido**.
  2. Digite ou cole o código de 6 caracteres no campo **Código da partida**.
  3. Clique em **Entrar**.
- **Pelo link direto (`/sala/<CODIGO>`):**
  1. Abra o link compartilhado pelo Jogador 1.
  2. Preencha **Seu apelido** no formulário **Entrar como Jogador 2 (azul)**.
  3. Clique em **Entrar na sala**.

### Durante e após a partida

- Assim que o Jogador 2 entra, o tabuleiro é exibido para ambos e o **Jogador 1 (vermelho)** faz a primeira jogada.
- Clique em qualquer coluna disponível na sua vez para soltar uma peça.
- Ao término (vitória ou empate), qualquer um dos jogadores pode clicar em **Jogar novamente** para iniciar uma revanche na mesma sala mantendo o placar.
- Caso um jogador feche a aba ou perca a conexão, a partida fica pausada até que ele reabra o mesmo link no mesmo navegador.

---

## Scripts disponíveis

| Comando | Descrição | Requer `.env.local`? |
| --- | --- | :---: |
| `npm run dev` | Inicia o servidor de desenvolvimento Next.js | Sim (para jogar) |
| `npm run build` | Gera o build de produção | Não |
| `npm run start` | Executa o build de produção | Sim |
| `npm run lint` | Executa a verificação estática com ESLint | Não |
| `npm run typecheck` | Verifica a tipagem com TypeScript (`tsc --noEmit`) | Não |
| `npm run testar:jogadas` | Testa gravidade, turnos e validação de jogadas | Não |
| `npm run testar:vitoria` | Testa detecção de vitória nas 4 direções | Não |
| `npm run testar:empate` | Testa detecção de empate com tabuleiro cheio | Não |
| `npm run testar:fluxo` | Executa a bateria local de regras e ordenação de partidas | Não |
| `npm run testar:supabase` | Valida acesso às tabelas e conexão com o Supabase Realtime | Sim |
| `npm run testar:tempo-real` | Testa sincronização, conflitos e reconexão entre dois clientes | Sim |
| `npm run testar:completo` | Validação ponta a ponta completa contra o Supabase real | Sim |

---

## Instruções para avaliação

### Como simular dois jogadores no mesmo computador

Como a identidade do jogador na sala é armazenada no `localStorage` do navegador, **não use duas abas normais do mesmo navegador** para simular jogadores diferentes (a segunda aba reconhecerá você como o mesmo jogador).

Para avaliar o fluxo multiplayer localmente, utilize uma das opções:

- Uma **janela normal** + uma **janela anônima/privada**; ou
- **Dois navegadores diferentes** (ex.: Chrome e Firefox/Edge); ou
- **Dois dispositivos** conectados à mesma rede local.

### Roteiro sugerido de verificação

1. **Verificação estática e testes locais (sem credenciais):**
   ```bash
   npm run lint
   npm run typecheck
   npm run testar:fluxo
   npm run build
   ```
2. **Verificação de integração contra o Supabase (com `.env.local` configurado):**
   ```bash
   npm run testar:supabase
   npm run testar:tempo-real
   npm run testar:completo
   ```
   > Nota: os scripts de integração criam salas de teste no banco. Como as políticas de RLS intencionalmente não habilitam `DELETE`, esses registros permanecem no banco sem afetar o funcionamento do jogo.
3. **Teste manual no navegador:**
   - Criar uma sala na Janela 1 (Jogador 1 — vermelho) e entrar pelo código ou link na Janela 2 (Jogador 2 — azul).
   - Abrir o mesmo link em uma terceira sessão para confirmar o bloqueio de entrada e o aviso de **modo espectador**.
   - Alternar jogadas e verificar sincronização imediata, bloqueio fora da vez e bloqueio de coluna cheia.
   - Completar 4 peças em linha (horizontal, vertical ou diagonal) e conferir o destaque das 4 peças vencedoras e a atualização do placar.
   - Clicar em **Jogar novamente** e conferir que o tabuleiro reinicia nos dois clientes mantendo o placar.
   - Fechar a aba de um jogador para observar o aviso de desconexão e pausa no oponente; reabrir o link no mesmo navegador para confirmar a reconexão sem perda do estado da partida.

### Limitações conhecidas do escopo

- **Sem autenticação/login:** o acesso ao Supabase utiliza a chave anônima com políticas RLS abertas para leitura/inserção/atualização (sem `DELETE`), e a validação das regras ocorre no cliente.
- **Recuperação de vaga por navegador:** ao limpar o `localStorage` ou trocar de dispositivo, o jogador não recupera a vaga anterior na mesma sala.
- **Placar por sala:** o placar é mantido enquanto os jogadores permanecem na mesma sala (incluindo revanches), não havendo ranking global entre salas diferentes.

---

## Integrantes

Projeto desenvolvido para a disciplina **DAW III — IFPB** por:

- **Arthur** — [@4rthurhr](https://github.com/4rthurhr)
- **Denilson Rodrigues** — [@Denilsonrsl](https://github.com/Denilsonrsl)
- **Pedro Henrik** — [@PedroSlv7](https://github.com/PedroSlv7)
