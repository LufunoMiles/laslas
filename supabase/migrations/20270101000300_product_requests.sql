create table public.product_requests (
  id uuid primary key default gen_random_uuid(),
  item text not null check (char_length(item) between 1 and 140),
  email text not null check (char_length(email) between 3 and 254),
  created_at timestamptz not null default now()
);
alter table public.product_requests enable row level security;
revoke all on public.product_requests from public, anon, authenticated;
grant insert (item, email) on public.product_requests to anon, authenticated;
grant select on public.product_requests to authenticated;
create policy product_requests_public_insert on public.product_requests
  for insert to anon, authenticated with check (true);
create policy product_requests_admin_read on public.product_requests
  for select to authenticated using ((select public.is_store_admin()));
