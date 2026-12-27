begin;

create sequence if not exists public.orders_order_number_seq;

alter table public.orders
  add column if not exists order_number bigint,
  add column if not exists notes text;

alter sequence public.orders_order_number_seq
  owned by public.orders.order_number;

alter table public.orders
  alter column order_number
  set default pg_catalog.nextval('public.orders_order_number_seq'::regclass);

update public.orders
  set notes = ''
  where notes is null;

alter table public.orders
  alter column notes set default '',
  alter column notes set not null;

update public.orders
  set order_number = pg_catalog.nextval('public.orders_order_number_seq'::regclass)
  where order_number is null;

select pg_catalog.setval(
  'public.orders_order_number_seq'::regclass,
  coalesce(max(order_number), 1),
  max(order_number) is not null
)
from public.orders;

alter table public.orders
  alter column order_number set not null;

create unique index if not exists orders_order_number_uidx
  on public.orders (order_number);

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_notes_length'
  ) then
    alter table public.orders
      add constraint orders_notes_length
      check (pg_catalog.char_length(notes) <= 500);
  end if;
end
$$;

revoke all privileges (order_number, notes)
  on table public.orders
  from public, anon, authenticated;

create or replace function public.place_order(
  p_request_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment text,
  p_delivery_address text,
  p_expected_subtotal numeric,
  p_items jsonb,
  p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line jsonb;
  v_item_id text;
  v_quantity integer;
  v_menu_item record;
  v_order_items jsonb := '[]'::jsonb;
  v_subtotal numeric(10, 2) := 0;
  v_order_id uuid;
  v_order_subtotal numeric(10, 2);
  v_order_number bigint;
  v_order_notes text;
  v_created_at timestamptz;
begin
  if p_request_id is null then
    raise exception 'Order request is invalid.';
  end if;

  if nullif(pg_catalog.btrim(p_customer_name), '') is null
     or pg_catalog.char_length(pg_catalog.btrim(p_customer_name)) > 100 then
    raise exception 'Enter a valid customer name.';
  end if;

  if p_customer_phone is null or p_customer_phone !~ '^[0-9]{10}$' then
    raise exception 'Enter a valid 10-digit phone number.';
  end if;

  if p_fulfillment is distinct from 'Takeaway' then
    raise exception 'Online orders are pickup only.';
  end if;

  if p_notes is not null and pg_catalog.char_length(pg_catalog.btrim(p_notes)) > 500 then
    raise exception 'Kitchen notes must be 500 characters or fewer.';
  end if;

  v_order_notes := coalesce(nullif(pg_catalog.btrim(p_notes), ''), '');

  if p_items is null or pg_catalog.jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Your cart is invalid.';
  end if;

  if pg_catalog.jsonb_array_length(p_items) < 1
     or pg_catalog.jsonb_array_length(p_items) > 30 then
    raise exception 'Your cart is empty or contains too many items.';
  end if;

  select id, subtotal, order_number
    into v_order_id, v_order_subtotal, v_order_number
    from public.orders
    where request_id = p_request_id;

  if found then
    return pg_catalog.jsonb_build_object(
      'order_id', v_order_id,
      'order_number', v_order_number,
      'subtotal', v_order_subtotal
    );
  end if;

  for v_line in
    select value
    from pg_catalog.jsonb_array_elements(p_items) as line(value)
  loop
    if pg_catalog.jsonb_typeof(v_line) <> 'object' then
      raise exception 'An item in your cart is invalid.';
    end if;

    v_item_id := nullif(pg_catalog.btrim(v_line ->> 'id'), '');

    begin
      v_quantity := (v_line ->> 'quantity')::integer;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'An item quantity is invalid.';
    end;

    if v_item_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 99 then
      raise exception 'An item in your cart is invalid.';
    end if;

    select id, name, price
      into v_menu_item
      from public.menu_items
      where id = v_item_id and is_available;

    if not found then
      raise exception 'A menu item is no longer available. Refresh the menu and try again.';
    end if;

    v_subtotal := v_subtotal + v_menu_item.price * v_quantity;
    v_order_items := v_order_items || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', v_menu_item.id,
        'name', v_menu_item.name,
        'unit_price', v_menu_item.price,
        'quantity', v_quantity
      )
    );
  end loop;

  if p_expected_subtotal is null or p_expected_subtotal <> v_subtotal then
    raise exception 'Menu prices changed. Refresh the menu and check your cart again.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('urban-spice-place-order:' || p_customer_phone, 0)
  );

  select id, subtotal, order_number
    into v_order_id, v_order_subtotal, v_order_number
    from public.orders
    where request_id = p_request_id;

  if found then
    return pg_catalog.jsonb_build_object(
      'order_id', v_order_id,
      'order_number', v_order_number,
      'subtotal', v_order_subtotal
    );
  end if;

  v_created_at := pg_catalog.clock_timestamp();

  if exists (
    select 1
    from public.orders
    where pg_catalog.right(
      pg_catalog.regexp_replace(customer_phone, '[^0-9]', '', 'g'),
      10
    ) = p_customer_phone
      and created_at >= v_created_at - interval '60 seconds'
  ) then
    raise exception 'Please wait 60 seconds before placing another order from this phone.';
  end if;

  insert into public.orders (
    request_id,
    customer_name,
    customer_phone,
    fulfillment,
    delivery_address,
    items,
    subtotal,
    notes,
    created_at
  )
  values (
    p_request_id,
    pg_catalog.btrim(p_customer_name),
    p_customer_phone,
    'Takeaway',
    null,
    v_order_items,
    v_subtotal,
    v_order_notes,
    v_created_at
  )
  on conflict (request_id) do nothing
  returning id, subtotal, order_number into v_order_id, v_order_subtotal, v_order_number;

  if v_order_id is null then
    select id, subtotal, order_number
      into v_order_id, v_order_subtotal, v_order_number
      from public.orders
      where request_id = p_request_id;
  end if;

  if v_order_id is null then
    raise exception 'The order could not be confirmed. Please try again.';
  end if;

  return pg_catalog.jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_order_subtotal
  );
end;
$$;

create or replace function public.place_order(
  p_request_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment text,
  p_delivery_address text,
  p_expected_subtotal numeric,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.place_order(
    p_request_id,
    p_customer_name,
    p_customer_phone,
    p_fulfillment,
    p_delivery_address,
    p_expected_subtotal,
    p_items,
    null::text
  );
end;
$$;

revoke all on function public.place_order(uuid, text, text, text, text, numeric, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, text, text, numeric, jsonb, text)
  to anon, authenticated;

revoke all on function public.place_order(uuid, text, text, text, text, numeric, jsonb)
  from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, text, text, numeric, jsonb)
  to anon, authenticated;

commit;
