alter table public.products
  add column special_price numeric(10,2),
  add column special_starts_at timestamptz,
  add column special_ends_at timestamptz,
  add constraint products_special_price_valid
    check (special_price is null or (special_price > 0 and special_price < price)),
  add constraint products_special_dates_valid
    check (special_starts_at is null or special_ends_at is null or special_ends_at > special_starts_at),
  add constraint products_special_window_requires_price
    check (special_price is not null or (special_starts_at is null and special_ends_at is null));

create or replace function public.place_order(order_request uuid, customer_name text, customer_phone text, payment_method text, basket jsonb)
returns public.orders language plpgsql security definer set search_path = ''
as $$
declare
  result public.orders;
  product public.products;
  item record;
  contents jsonb := '[]';
  amount numeric := 0;
  effective_price numeric;
begin
  if auth.uid() is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if basket is null or jsonb_typeof(basket) <> 'array' then
    raise exception 'Invalid basket' using errcode = '22023';
  end if;
  if jsonb_array_length(basket) not between 1 and 100 then
    raise exception 'Invalid basket size' using errcode = '22023';
  end if;
  insert into public.orders(account_id, request_id, customer, phone, payment)
  values (auth.uid(), order_request, customer_name, customer_phone, payment_method)
  on conflict (account_id, request_id) do nothing returning * into result;
  if not found then
    select * into strict result from public.orders where account_id = auth.uid() and request_id = order_request;
    return result;
  end if;
  for item in select entry.id, entry.qty
    from jsonb_to_recordset(basket) as entry(id integer, qty integer) order by entry.id
  loop
    if item.id is null or item.qty is null or item.qty not between 1 and 10000 then
      raise exception 'Invalid basket item' using errcode = '22023';
    end if;
    update public.products set stock = stock - item.qty
      where id = item.id and stock >= item.qty returning * into product;
    if not found then
      raise exception 'Stock changed. Please review your basket.' using errcode = 'P0001';
    end if;
    effective_price := case
      when product.special_price is not null
        and (product.special_starts_at is null or product.special_starts_at <= now())
        and (product.special_ends_at is null or product.special_ends_at >= now())
      then product.special_price
      else product.price
    end;
    amount := amount + effective_price * item.qty;
    contents := contents || jsonb_build_array(jsonb_build_object(
      'product_id', product.id, 'name', product.name, 'price', effective_price, 'qty', item.qty
    ));
  end loop;
  update public.orders set total = amount, items = contents where id = result.id returning * into result;
  return result;
end;
$$;
revoke all on function public.place_order(uuid, text, text, text, jsonb) from public;
grant execute on function public.place_order(uuid, text, text, text, jsonb) to authenticated;
