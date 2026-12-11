-- Lig-4: salas, jogadores, partidas e pontuação

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  nickname text not null check (char_length(nickname) between 1 and 20),
  created_at timestamptz not null default now(),
  unique (room_id, slot)
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  board jsonb not null default '[[0,0,0,0,0,0,0],[0,0,0,0,0,0,0],[0,0,0,0,0,0,0],[0,0,0,0,0,0,0],[0,0,0,0,0,0,0],[0,0,0,0,0,0,0]]'::jsonb,
  current_turn smallint not null default 1 check (current_turn in (1, 2)),
  status text not null default 'in_progress' check (status in ('in_progress', 'won', 'draw')),
  winner_slot smallint check (winner_slot in (1, 2)),
  move_count smallint not null default 0 check (move_count between 0 and 42),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'won') = (winner_slot is not null))
);

create table public.scores (
  player_id uuid primary key references public.players(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  wins integer not null default 0 check (wins >= 0)
);

create index players_room_id_idx on public.players (room_id);
create index games_room_id_idx on public.games (room_id);
create index scores_room_id_idx on public.scores (room_id);

-- RLS: sem login, o acesso é feito pela chave anônima
alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.games enable row level security;
alter table public.scores enable row level security;

create policy "rooms_select" on public.rooms for select to anon, authenticated using (true);
create policy "rooms_insert" on public.rooms for insert to anon, authenticated with check (true);
create policy "rooms_update" on public.rooms for update to anon, authenticated using (true) with check (true);

create policy "players_select" on public.players for select to anon, authenticated using (true);
create policy "players_insert" on public.players for insert to anon, authenticated with check (true);

create policy "games_select" on public.games for select to anon, authenticated using (true);
create policy "games_insert" on public.games for insert to anon, authenticated with check (true);
create policy "games_update" on public.games for update to anon, authenticated using (true) with check (true);

create policy "scores_select" on public.scores for select to anon, authenticated using (true);
create policy "scores_insert" on public.scores for insert to anon, authenticated with check (true);
create policy "scores_update" on public.scores for update to anon, authenticated using (true) with check (true);

-- Realtime
alter publication supabase_realtime add table public.rooms, public.players, public.games, public.scores;
