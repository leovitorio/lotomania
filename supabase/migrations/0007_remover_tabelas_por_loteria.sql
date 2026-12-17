-- Remove as tabelas antigas por loteria, substituídas por `sorteios` e `jogos` (0006).
-- Conferido antes: nenhum concurso ou jogo existia só nelas.

drop table if exists public.lotomania_sorteios;
drop table if exists public.lotofacil_sorteios;
drop table if exists public.lotomania_jogos;
drop table if exists public.lotofacil_jogos;

-- Funções que só serviam a essas tabelas (as atuais são sorteios_versao e sorteios_touch)
drop function if exists public.lotomania_sorteios_versao();
drop function if exists public.lotofacil_sorteios_versao();
drop function if exists public.lotomania_sorteios_touch();

notify pgrst, 'reload schema';
