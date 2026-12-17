-- Uma linha por concurso (antes: um único texto de ~240 KB com tudo).
-- Salvar passa a enviar só o concurso alterado; o app baixa só o que mudou.
-- A tabela antiga (lotomania_resultados) fica intacta como backup.

create table if not exists public.lotomania_sorteios (
  id            integer primary key,
  numeros       smallint[] not null check (cardinality(numeros) = 20),
  data          date,
  atualizado_em timestamptz not null default now()
);

create index if not exists lotomania_sorteios_atualizado_em_idx
  on public.lotomania_sorteios (atualizado_em);

-- Toda alteração atualiza o carimbo de tempo (usado na sincronização incremental)
create or replace function public.lotomania_sorteios_touch()
returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists lotomania_sorteios_touch on public.lotomania_sorteios;
create trigger lotomania_sorteios_touch
  before insert or update on public.lotomania_sorteios
  for each row execute function public.lotomania_sorteios_touch();

-- "Versão" leve dos dados: o app compara com o cache local para saber se precisa baixar algo
create or replace function public.lotomania_sorteios_versao()
returns json language sql stable as $$
  select json_build_object('versao', max(atualizado_em), 'total', count(*))
  from public.lotomania_sorteios
$$;

-- Copia os concursos do texto antigo ("id - nums - dd/mm/aaaa")
insert into public.lotomania_sorteios (id, numeros, data)
select p.id, p.numeros, p.data
from public.lotomania_resultados r
cross join lateral regexp_split_to_table(r.conteudo, E'\n') as linha
cross join lateral (
  select regexp_match(btrim(linha, E' \r\t'), '^(\d+)\s*-\s*([\d,\s]+?)\s*(?:-\s*(\d{2}/\d{2}/\d{4}))?$') as m
) x
cross join lateral (
  select x.m[1]::integer as id,
         string_to_array(regexp_replace(x.m[2], '\s', '', 'g'), ',')::smallint[] as numeros,
         to_date(x.m[3], 'DD/MM/YYYY') as data
) p
where r.id = 1 and x.m is not null and cardinality(p.numeros) = 20
on conflict (id) do nothing;

-- Mesmo nível de acesso que o app já tinha sobre os resultados (+ excluir, que antes
-- era feito reescrevendo o texto inteiro)
alter table public.lotomania_sorteios enable row level security;
drop policy if exists "sorteios_select" on public.lotomania_sorteios;
drop policy if exists "sorteios_insert" on public.lotomania_sorteios;
drop policy if exists "sorteios_update" on public.lotomania_sorteios;
drop policy if exists "sorteios_delete" on public.lotomania_sorteios;
create policy "sorteios_select" on public.lotomania_sorteios for select using (true);
create policy "sorteios_insert" on public.lotomania_sorteios for insert with check (true);
create policy "sorteios_update" on public.lotomania_sorteios for update using (true) with check (true);
create policy "sorteios_delete" on public.lotomania_sorteios for delete using (true);
grant select, insert, update, delete on public.lotomania_sorteios to anon;
grant execute on function public.lotomania_sorteios_versao() to anon;

notify pgrst, 'reload schema';
