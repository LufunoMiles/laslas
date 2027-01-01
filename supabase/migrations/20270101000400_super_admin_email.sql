create or replace function public.is_store_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users as account
    where account.id = (select auth.uid())
      and account.email_confirmed_at is not null
      and lower(coalesce(account.email, '')) = 'uchedd21002@gmail.com'
  ) or exists (
    select 1 from private.admins
    where user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;
