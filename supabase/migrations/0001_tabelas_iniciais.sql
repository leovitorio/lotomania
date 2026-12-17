-- Tabelas usadas pelo app. Idempotente: não altera tabelas já existentes.

-- Linha única (id = 1) com o conteúdo completo do .txt de resultados
create table if not exists public.lotomania_resultados (
  id            integer primary key,
  conteudo      text,
  atualizado_em timestamptz default now()
);

-- Jogos do usuário (id = Date.now() gerado no navegador)
create table if not exists public.lotomania_jogos (
  id        bigint primary key,
  nome      text,
  numeros   integer[] not null,
  criado_em text
);
