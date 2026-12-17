-- Módulo Lotofácil: mesma estrutura da Lotomania (uma linha por concurso + jogos cadastrados).
-- O histórico é importado por scripts/importar-historico.mjs.

create table if not exists public.lotofacil_sorteios (
  id            integer primary key,
  numeros       smallint[] not null check (cardinality(numeros) = 15),
  data          date,
  atualizado_em timestamptz not null default now()
);

create index if not exists lotofacil_sorteios_atualizado_em_idx
  on public.lotofacil_sorteios (atualizado_em);

-- Reaproveita a função de carimbo de tempo da Lotomania (genérica)
drop trigger if exists lotofacil_sorteios_touch on public.lotofacil_sorteios;
create trigger lotofacil_sorteios_touch
  before insert or update on public.lotofacil_sorteios
  for each row execute function public.lotomania_sorteios_touch();

create or replace function public.lotofacil_sorteios_versao()
returns json language sql stable as $$
  select json_build_object('versao', max(atualizado_em), 'total', count(*))
  from public.lotofacil_sorteios
$$;

create table if not exists public.lotofacil_jogos (
  id        bigint primary key,
  nome      text,
  numeros   integer[] not null,
  criado_em text
);

alter table public.lotofacil_sorteios enable row level security;
drop policy if exists "sorteios_select" on public.lotofacil_sorteios;
drop policy if exists "sorteios_insert" on public.lotofacil_sorteios;
drop policy if exists "sorteios_update" on public.lotofacil_sorteios;
drop policy if exists "sorteios_delete" on public.lotofacil_sorteios;
create policy "sorteios_select" on public.lotofacil_sorteios for select using (true);
create policy "sorteios_insert" on public.lotofacil_sorteios for insert with check (true);
create policy "sorteios_update" on public.lotofacil_sorteios for update using (true) with check (true);
create policy "sorteios_delete" on public.lotofacil_sorteios for delete using (true);
grant select, insert, update, delete on public.lotofacil_sorteios to anon;
grant execute on function public.lotofacil_sorteios_versao() to anon;

alter table public.lotofacil_jogos enable row level security;
drop policy if exists "jogos_select" on public.lotofacil_jogos;
drop policy if exists "jogos_insert" on public.lotofacil_jogos;
drop policy if exists "jogos_update" on public.lotofacil_jogos;
drop policy if exists "jogos_delete" on public.lotofacil_jogos;
create policy "jogos_select" on public.lotofacil_jogos for select using (true);
create policy "jogos_insert" on public.lotofacil_jogos for insert with check (true);
create policy "jogos_update" on public.lotofacil_jogos for update using (true) with check (true);
create policy "jogos_delete" on public.lotofacil_jogos for delete using (true);
grant select, insert, update, delete on public.lotofacil_jogos to anon;

notify pgrst, 'reload schema';
