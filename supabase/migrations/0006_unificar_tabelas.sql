-- Unifica as tabelas por loteria em duas: `sorteios` e `jogos`, com a coluna `loteria`.
-- Uma loteria nova passa a precisar só da configuração no app (src/lib/loterias.js).
-- As tabelas antigas (<loteria>_sorteios / <loteria>_jogos) ficam por alguns dias como
-- garantia para aparelhos com a versão anterior do app; serão apagadas numa próxima migração.

/* ── Sorteios ── */
create table if not exists public.sorteios (
  loteria       text        not null,
  id            integer     not null,
  numeros       smallint[]  not null check (cardinality(numeros) between 1 and 50),
  data          date,
  atualizado_em timestamptz not null default now(),
  primary key (loteria, id)
);

create index if not exists sorteios_loteria_atualizado_em_idx
  on public.sorteios (loteria, atualizado_em);

create or replace function public.sorteios_touch()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists sorteios_touch on public.sorteios;
create trigger sorteios_touch
  before insert or update on public.sorteios
  for each row execute function public.sorteios_touch();

-- "Versão" leve dos sorteios de uma loteria (o app compara com o cache local)
create or replace function public.sorteios_versao(p_loteria text)
returns json language sql stable as $$
  select json_build_object('versao', max(atualizado_em), 'total', count(*))
  from public.sorteios
  where loteria = p_loteria
$$;

/* ── Jogos cadastrados ── */
create table if not exists public.jogos (
  id        bigint  primary key,
  loteria   text    not null,
  nome      text,
  numeros   integer[] not null,
  criado_em text
);

create index if not exists jogos_loteria_idx on public.jogos (loteria, id);

/* ── Cópia dos dados ── */
insert into public.sorteios (loteria, id, numeros, data)
select 'lotomania', id, numeros, data from public.lotomania_sorteios
on conflict do nothing;

insert into public.sorteios (loteria, id, numeros, data)
select 'lotofacil', id, numeros, data from public.lotofacil_sorteios
on conflict do nothing;

insert into public.jogos (id, loteria, nome, numeros, criado_em)
select id, 'lotomania', nome, numeros, criado_em from public.lotomania_jogos
on conflict do nothing;

insert into public.jogos (id, loteria, nome, numeros, criado_em)
select id, 'lotofacil', nome, numeros, criado_em from public.lotofacil_jogos
on conflict do nothing;

/* ── Acesso (mesmo nível das tabelas antigas) ── */
alter table public.sorteios enable row level security;
drop policy if exists "sorteios_select" on public.sorteios;
drop policy if exists "sorteios_insert" on public.sorteios;
drop policy if exists "sorteios_update" on public.sorteios;
drop policy if exists "sorteios_delete" on public.sorteios;
create policy "sorteios_select" on public.sorteios for select using (true);
create policy "sorteios_insert" on public.sorteios for insert with check (true);
create policy "sorteios_update" on public.sorteios for update using (true) with check (true);
create policy "sorteios_delete" on public.sorteios for delete using (true);
grant select, insert, update, delete on public.sorteios to anon;
grant execute on function public.sorteios_versao(text) to anon;

alter table public.jogos enable row level security;
drop policy if exists "jogos_select" on public.jogos;
drop policy if exists "jogos_insert" on public.jogos;
drop policy if exists "jogos_update" on public.jogos;
drop policy if exists "jogos_delete" on public.jogos;
create policy "jogos_select" on public.jogos for select using (true);
create policy "jogos_insert" on public.jogos for insert with check (true);
create policy "jogos_update" on public.jogos for update using (true) with check (true);
create policy "jogos_delete" on public.jogos for delete using (true);
grant select, insert, update, delete on public.jogos to anon;

/* ── Texto antigo com todos os concursos (substituído em 0003, não é mais usado) ── */
drop table if exists public.lotomania_resultados;

notify pgrst, 'reload schema';
