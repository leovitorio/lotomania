-- Permite que o app desligue as notificações do PRÓPRIO aparelho.
-- A chave anon continua sem ler/apagar a tabela; só remove a inscrição cujo
-- endpoint ela conhece (o endpoint é único e secreto de cada aparelho).
create or replace function public.remover_inscricao_push(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint;
$$;

revoke all on function public.remover_inscricao_push(text) from public;
grant execute on function public.remover_inscricao_push(text) to anon;

notify pgrst, 'reload schema';
