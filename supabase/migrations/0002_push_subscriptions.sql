-- Celulares/navegadores inscritos para receber notificações.
create table if not exists public.push_subscriptions (
  endpoint  text primary key,
  p256dh    text not null,
  auth      text not null,
  criado_em timestamptz default now()
);

-- O app (chave anon) só pode se inscrever; ler e apagar fica para o robô,
-- que conecta direto no banco.
alter table public.push_subscriptions enable row level security;
drop policy if exists "anon pode se inscrever" on public.push_subscriptions;
create policy "anon pode se inscrever" on public.push_subscriptions
  for insert to anon with check (true);
grant insert on public.push_subscriptions to anon;

notify pgrst, 'reload schema';
