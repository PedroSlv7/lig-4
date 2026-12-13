# Lig-4

Jogo Lig-4 (Connect Four) multiplayer em tempo real. Projeto 3 da disciplina DAW III (IFPB).

## Tecnologias
- Next.js, React e TypeScript
- Supabase para o multiplayer (a partir da Issue 02)

## Como rodar
Requisitos: Node.js 20.9 ou superior e npm.

    npm install
    npm run dev

Abra http://localhost:3000 no navegador.

## Scripts
- `npm run dev`: servidor de desenvolvimento
- `npm run build`: build de produção
- `npm run start`: roda o build de produção
- `npm run lint`: verifica o código com ESLint
- `npm run typecheck`: verifica os tipos com TypeScript
- `npm run testar:jogadas`, `testar:vitoria`, `testar:empate`, `testar:fluxo`: testes locais das regras e ordenação de estado
- `npm run testar:supabase`, `testar:tempo-real`, `testar:completo`: testes de integração e sincronização em dois clientes contra o Supabase (exigem `.env.local`)

## Documentação
- [Arquitetura](docs/ARQUITETURA.md)
