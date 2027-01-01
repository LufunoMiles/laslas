-- Guest storefronts may read the public product catalogue. Orders remain authenticated.
grant select on public.products to anon;
create policy products_public_read on public.products for select to anon using (true);
