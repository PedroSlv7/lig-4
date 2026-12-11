# Arquitetura — Lig-4

## Stack
- Next.js 16 (App Router) com React 19 e TypeScript
- npm como gerenciador de pacotes
- ESLint (config do Next)
- Estilos com CSS global e CSS Modules (sem Tailwind)
- Multiplayer em tempo real com Supabase (banco + Realtime)

## Estrutura de pastas

    src/
      app/          rotas e páginas (App Router); junta as outras camadas
      components/   interface: tabuleiro, peças, telas
      game/         regras do jogo em TypeScript puro
      lib/          integração multiplayer (Supabase)
      types/        tipos compartilhados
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

## Em aberto
- Arquitetura multiplayer definitiva (modelagem no Supabase, sincronização, controle de turnos): Issue 02.
