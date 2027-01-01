-- Correct error signaling and JSONB initialization for order RPCs.
create or replace function public.place_order(
  order_request uuid,
  customer_name text,
  customer_phone text,
  payment_method text,
  basket jsonb,
  fulfillment_method text,
  delivery_location text
) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  result public.orders;
  product public.products;
  item record;
  contents jsonb := '[]'::jsonb;
  amount numeric := 0;
  effective_price numeric;
  charged_delivery_fee numeric := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if fulfillment_method not in ('collection', 'delivery') then
    raise exception 'Invalid fulfillment method' using errcode = '22023';
  end if;
  if fulfillment_method = 'delivery' and char_length(trim(coalesce(delivery_location, ''))) not between 5 and 500 then
    raise exception 'Enter a delivery address' using errcode = '22023';
  end if;
  if basket is null or jsonb_typeof(basket) <> 'array' then
    raise exception 'Invalid basket' using errcode = '22023';
  end if;
  if jsonb_array_length(basket) not between 1 and 100 then
    raise exception 'Invalid basket size' using errcode = '22023';
  end if;
  if fulfillment_method = 'delivery' then
    select settings.delivery_fee into charged_delivery_fee from public.store_settings as settings where settings.id = 1;
    charged_delivery_fee := coalesce(charged_delivery_fee, 0);
  end if;
  insert into public.orders(account_id, request_id, customer, phone, payment, fulfillment, delivery_address, delivery_fee)
  values (
    auth.uid(), order_request, customer_name, customer_phone, payment_method,
    fulfillment_method, case when fulfillment_method = 'delivery' then trim(delivery_location) else '' end,
    charged_delivery_fee
  )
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
  update public.orders
  set total = amount + charged_delivery_fee, items = contents
  where id = result.id returning * into result;
  return result;
end;
$$;

create or replace function public.update_order_status(order_id uuid, next_status text) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  current_order public.orders;
begin
  if not (select public.is_store_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if next_status not in ('received', 'preparing', 'ready', 'completed', 'cancelled') then
    raise exception 'Invalid order status' using errcode = '22023';
  end if;
  select * into current_order from public.orders where id = order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if current_order.status in ('completed', 'cancelled') then
    raise exception 'This order is already closed' using errcode = 'P0001';
  end if;
  if next_status = 'cancelled' then
    update public.products p set stock = p.stock + entry.qty
    from (
      select line.product_id, sum(line.qty) as qty
      from jsonb_to_recordset(current_order.items) as line(product_id integer, qty integer)
      where line.product_id is not null
      group by line.product_id
    ) as entry
    where p.id = entry.product_id;
  end if;
  update public.orders set status = next_status, updated_at = now()
  where id = current_order.id returning * into current_order;
  return current_order;
end;
$$;

revoke all on function public.place_order(uuid, text, text, text, jsonb, text, text) from public;
grant execute on function public.place_order(uuid, text, text, text, jsonb, text, text) to authenticated;
revoke all on function public.update_order_status(uuid, text) from public;
grant execute on function public.update_order_status(uuid, text) to authenticated;
