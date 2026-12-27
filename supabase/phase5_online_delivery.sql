begin;

alter table public.staff_members
  add column if not exists is_admin boolean not null default false;

alter table public.orders
  add column if not exists delivery_landmark text,
  add column if not exists customer_latitude numeric(10, 7),
  add column if not exists customer_longitude numeric(10, 7),
  add column if not exists delivery_distance_km numeric(8, 3),
  add column if not exists delivery_charge numeric(10, 2),
  add column if not exists total numeric(10, 2),
  add column if not exists payment_method text,
  add column if not exists delivery_address_checked_at timestamptz;

update public.orders
  set delivery_charge = 0
  where delivery_charge is null;

update public.orders
  set total = subtotal + delivery_charge
  where total is null;

alter table public.orders
  alter column delivery_charge set default 0,
  alter column delivery_charge set not null,
  alter column total set not null;

alter table public.orders
  drop constraint if exists orders_status_allowed;

alter table public.orders
  add constraint orders_status_allowed
  check (status in ('new', 'accepted', 'rejected', 'preparing', 'ready', 'out_for_delivery', 'completed'))
  not valid;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_delivery_details_valid'
  ) then
    alter table public.orders
      add constraint orders_delivery_details_valid
      check (
        fulfillment <> 'Delivery'
        or (
          nullif(pg_catalog.btrim(delivery_address), '') is not null
          and nullif(pg_catalog.btrim(delivery_landmark), '') is not null
          and customer_latitude is not null
          and customer_latitude between -90 and 90
          and customer_longitude is not null
          and customer_longitude between -180 and 180
          and delivery_distance_km is not null
          and delivery_distance_km >= 0
          and delivery_charge >= 0
          and payment_method is not null
          and payment_method in ('cash_on_delivery', 'upi_on_delivery')
        )
      )
      not valid;
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_total_matches_food_and_delivery'
  ) then
    alter table public.orders
      add constraint orders_total_matches_food_and_delivery
      check (total = subtotal + delivery_charge)
      not valid;
  end if;
end
$$;

create table if not exists public.delivery_settings (
  singleton boolean primary key default true check (singleton),
  shop_latitude numeric(10, 7) not null check (shop_latitude between -90 and 90),
  shop_longitude numeric(10, 7) not null check (shop_longitude between -180 and 180),
  max_delivery_km numeric(5, 2) not null check (max_delivery_km > 0),
  first_tier_max_km numeric(5, 2) not null check (first_tier_max_km > 0 and first_tier_max_km <= max_delivery_km),
  first_tier_charge numeric(10, 2) not null check (first_tier_charge >= 0),
  second_tier_charge numeric(10, 2) not null check (second_tier_charge >= 0),
  free_delivery_min_food_total numeric(10, 2) not null check (free_delivery_min_food_total > 0),
  minimum_food_total numeric(10, 2) not null check (minimum_food_total > 0),
  updated_at timestamptz not null default pg_catalog.now(),
  check (free_delivery_min_food_total >= minimum_food_total)
);

insert into public.delivery_settings (
  singleton,
  shop_latitude,
  shop_longitude,
  max_delivery_km,
  first_tier_max_km,
  first_tier_charge,
  second_tier_charge,
  free_delivery_min_food_total,
  minimum_food_total
)
values (true, 17.5029023, 78.4689103, 3.00, 1.50, 20.00, 35.00, 399.00, 149.00)
on conflict (singleton) do nothing;

alter table public.delivery_settings enable row level security;
revoke all on table public.delivery_settings from public, anon, authenticated;
grant select on table public.delivery_settings to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'delivery_settings'
      and policyname = 'public_read_delivery_settings'
  ) then
    create policy public_read_delivery_settings
      on public.delivery_settings
      for select
      to anon, authenticated
      using (true);
  end if;
end
$$;

create or replace function public.is_staff_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_members as sm
    where sm.user_id = (select auth.uid())
      and sm.is_admin
  );
$$;

revoke all on function public.is_staff_admin() from public, anon;
grant execute on function public.is_staff_admin() to authenticated;

create or replace function public.staff_update_delivery_settings(
  p_shop_latitude numeric,
  p_shop_longitude numeric,
  p_max_delivery_km numeric,
  p_first_tier_max_km numeric,
  p_first_tier_charge numeric,
  p_second_tier_charge numeric,
  p_free_delivery_min_food_total numeric,
  p_minimum_food_total numeric
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_staff_admin(), false) then
    raise exception 'Only delivery admins can change delivery settings.' using errcode = '42501';
  end if;

  if p_shop_latitude is null or p_shop_latitude not between -90 and 90
     or p_shop_longitude is null or p_shop_longitude not between -180 and 180 then
    raise exception 'Enter valid shop coordinates.';
  end if;

  if p_max_delivery_km is null or p_max_delivery_km <= 0 or p_max_delivery_km > 50
     or p_first_tier_max_km is null or p_first_tier_max_km <= 0
     or p_first_tier_max_km > p_max_delivery_km then
    raise exception 'Delivery distance bands are invalid.';
  end if;

  if p_first_tier_charge is null or p_first_tier_charge < 0
     or p_second_tier_charge is null or p_second_tier_charge < 0 then
    raise exception 'Delivery charges cannot be negative.';
  end if;

  if p_minimum_food_total is null or p_minimum_food_total <= 0
     or p_free_delivery_min_food_total is null
     or p_free_delivery_min_food_total < p_minimum_food_total then
    raise exception 'Minimum and free-delivery food totals are invalid.';
  end if;

  update public.delivery_settings
    set shop_latitude = p_shop_latitude,
        shop_longitude = p_shop_longitude,
        max_delivery_km = p_max_delivery_km,
        first_tier_max_km = p_first_tier_max_km,
        first_tier_charge = p_first_tier_charge,
        second_tier_charge = p_second_tier_charge,
        free_delivery_min_food_total = p_free_delivery_min_food_total,
        minimum_food_total = p_minimum_food_total,
        updated_at = pg_catalog.clock_timestamp()
    where singleton;

  if not found then
    raise exception 'Delivery settings are missing.';
  end if;

  return true;
end;
$$;

revoke all on function public.staff_update_delivery_settings(numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric)
  from public, anon, authenticated;
grant execute on function public.staff_update_delivery_settings(numeric, numeric, numeric, numeric, numeric, numeric, numeric, numeric)
  to authenticated;

create or replace function public.place_order(
  p_request_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_fulfillment text,
  p_delivery_address text,
  p_expected_subtotal numeric,
  p_items jsonb,
  p_notes text,
  p_delivery_landmark text,
  p_customer_latitude numeric,
  p_customer_longitude numeric,
  p_payment_method text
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
  v_settings public.delivery_settings%rowtype;
  v_order_items jsonb := '[]'::jsonb;
  v_subtotal numeric(10, 2) := 0;
  v_delivery_charge numeric(10, 2) := 0;
  v_total numeric(10, 2);
  v_order_id uuid;
  v_order_subtotal numeric(10, 2);
  v_order_number bigint;
  v_order_delivery_charge numeric(10, 2);
  v_order_total numeric(10, 2);
  v_order_distance numeric(8, 3);
  v_order_notes text;
  v_created_at timestamptz;
  v_shop_latitude double precision;
  v_shop_longitude double precision;
  v_customer_latitude double precision;
  v_customer_longitude double precision;
  v_haversine double precision;
  v_distance_raw double precision;
  v_distance_snapshot numeric(8, 3);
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

  if p_fulfillment is null or p_fulfillment not in ('Takeaway', 'Delivery') then
    raise exception 'Choose a valid order type.';
  end if;

  if p_notes is not null and pg_catalog.char_length(pg_catalog.btrim(p_notes)) > 500 then
    raise exception 'Kitchen notes must be 500 characters or fewer.';
  end if;
  v_order_notes := coalesce(nullif(pg_catalog.btrim(p_notes), ''), '');

  if p_fulfillment = 'Delivery' then
    if nullif(pg_catalog.btrim(p_delivery_address), '') is null
       or pg_catalog.char_length(pg_catalog.btrim(p_delivery_address)) > 500 then
      raise exception 'Enter a full delivery address (up to 500 characters).';
    end if;

    if nullif(pg_catalog.btrim(p_delivery_landmark), '') is null
       or pg_catalog.char_length(pg_catalog.btrim(p_delivery_landmark)) > 150 then
      raise exception 'Enter a nearby landmark (up to 150 characters).';
    end if;

    if p_customer_latitude is null or p_customer_latitude not between -90 and 90
       or p_customer_longitude is null or p_customer_longitude not between -180 and 180 then
      raise exception 'Allow location access to place an online delivery order.';
    end if;

    if p_payment_method is null or p_payment_method not in ('cash_on_delivery', 'upi_on_delivery') then
      raise exception 'Choose cash or UPI on delivery.';
    end if;
  elsif p_delivery_address is not null
        or p_delivery_landmark is not null
        or p_customer_latitude is not null
        or p_customer_longitude is not null
        or p_payment_method is not null then
    raise exception 'Pickup orders cannot include delivery details.';
  end if;

  if p_items is null or pg_catalog.jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Your cart is invalid.';
  end if;

  if pg_catalog.jsonb_array_length(p_items) < 1
     or pg_catalog.jsonb_array_length(p_items) > 30 then
    raise exception 'Your cart is empty or contains too many items.';
  end if;

  select id, subtotal, order_number, delivery_charge, total, delivery_distance_km
    into v_order_id, v_order_subtotal, v_order_number, v_order_delivery_charge, v_order_total, v_order_distance
    from public.orders
    where request_id = p_request_id;

  if found then
    return pg_catalog.jsonb_build_object(
      'order_id', v_order_id,
      'order_number', v_order_number,
      'subtotal', v_order_subtotal,
      'delivery_charge', v_order_delivery_charge,
      'total', v_order_total,
      'distance_km', v_order_distance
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

  if p_fulfillment = 'Delivery' then
    select *
      into v_settings
      from public.delivery_settings
      where singleton
      for share;

    if not found then
      raise exception 'Delivery settings are unavailable. Please use WhatsApp.';
    end if;

    if v_subtotal < v_settings.minimum_food_total then
      raise exception 'Delivery orders require at least ₹% in food items.', v_settings.minimum_food_total;
    end if;

    v_shop_latitude := v_settings.shop_latitude::double precision;
    v_shop_longitude := v_settings.shop_longitude::double precision;
    v_customer_latitude := p_customer_latitude::double precision;
    v_customer_longitude := p_customer_longitude::double precision;

    v_haversine :=
      pg_catalog.power(pg_catalog.sin(pg_catalog.radians(v_customer_latitude - v_shop_latitude) / 2), 2)
      + pg_catalog.cos(pg_catalog.radians(v_shop_latitude))
      * pg_catalog.cos(pg_catalog.radians(v_customer_latitude))
      * pg_catalog.power(pg_catalog.sin(pg_catalog.radians(v_customer_longitude - v_shop_longitude) / 2), 2);
    v_distance_raw := 2 * 6371 * pg_catalog.asin(
      pg_catalog.sqrt(least(1::double precision, greatest(0::double precision, v_haversine)))
    );
    v_distance_snapshot := pg_catalog.round(v_distance_raw::numeric, 3);

    if v_distance_raw > v_settings.max_delivery_km then
      raise exception 'This location is outside our % km delivery area. Please use WhatsApp to check availability.', v_settings.max_delivery_km;
    end if;

    if v_subtotal >= v_settings.free_delivery_min_food_total then
      v_delivery_charge := 0;
    elsif v_distance_raw <= v_settings.first_tier_max_km then
      v_delivery_charge := v_settings.first_tier_charge;
    else
      v_delivery_charge := v_settings.second_tier_charge;
    end if;
  else
    v_distance_snapshot := null;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('urban-spice-place-order:' || p_customer_phone, 0)
  );

  select id, subtotal, order_number, delivery_charge, total, delivery_distance_km
    into v_order_id, v_order_subtotal, v_order_number, v_order_delivery_charge, v_order_total, v_order_distance
    from public.orders
    where request_id = p_request_id;

  if found then
    return pg_catalog.jsonb_build_object(
      'order_id', v_order_id,
      'order_number', v_order_number,
      'subtotal', v_order_subtotal,
      'delivery_charge', v_order_delivery_charge,
      'total', v_order_total,
      'distance_km', v_order_distance
    );
  end if;

  v_total := v_subtotal + v_delivery_charge;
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
    delivery_landmark,
    customer_latitude,
    customer_longitude,
    delivery_distance_km,
    delivery_charge,
    total,
    payment_method,
    items,
    subtotal,
    notes,
    created_at
  )
  values (
    p_request_id,
    pg_catalog.btrim(p_customer_name),
    p_customer_phone,
    p_fulfillment,
    case when p_fulfillment = 'Delivery' then pg_catalog.btrim(p_delivery_address) else null end,
    case when p_fulfillment = 'Delivery' then pg_catalog.btrim(p_delivery_landmark) else null end,
    case when p_fulfillment = 'Delivery' then p_customer_latitude else null end,
    case when p_fulfillment = 'Delivery' then p_customer_longitude else null end,
    v_distance_snapshot,
    v_delivery_charge,
    v_total,
    case when p_fulfillment = 'Delivery' then p_payment_method else null end,
    v_order_items,
    v_subtotal,
    v_order_notes,
    v_created_at
  )
  on conflict (request_id) do nothing
  returning id, subtotal, order_number, delivery_charge, total, delivery_distance_km
    into v_order_id, v_order_subtotal, v_order_number, v_order_delivery_charge, v_order_total, v_order_distance;

  if v_order_id is null then
    select id, subtotal, order_number, delivery_charge, total, delivery_distance_km
      into v_order_id, v_order_subtotal, v_order_number, v_order_delivery_charge, v_order_total, v_order_distance
      from public.orders
      where request_id = p_request_id;
  end if;

  if v_order_id is null then
    raise exception 'The order could not be confirmed. Please try again.';
  end if;

  return pg_catalog.jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_order_subtotal,
    'delivery_charge', v_order_delivery_charge,
    'total', v_order_total,
    'distance_km', v_order_distance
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
  p_items jsonb,
  p_notes text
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
    p_notes,
    null::text,
    null::numeric,
    null::numeric,
    null::text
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

create or replace function public.staff_update_order_status(
  p_order_id uuid,
  p_new_status text,
  p_address_reviewed boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_status text;
  v_fulfillment text;
  v_updated_status text;
begin
  if not coalesce(public.is_approved_staff(), false) then
    raise exception 'Only approved staff can update orders.' using errcode = '42501';
  end if;

  if p_order_id is null
     or p_new_status is null
     or p_new_status not in ('accepted', 'rejected', 'preparing', 'ready', 'out_for_delivery', 'completed') then
    raise exception 'The requested order status is invalid.';
  end if;

  select status, fulfillment
    into v_current_status, v_fulfillment
    from public.orders
    where id = p_order_id
    for update;

  if not found then
    raise exception 'The order could not be found.';
  end if;

  if v_current_status = 'new'
     and v_fulfillment = 'Delivery'
     and p_new_status = 'accepted'
     and not coalesce(p_address_reviewed, false) then
    raise exception 'Confirm that the delivery address and landmark were reviewed before accepting.';
  end if;

  if not (
    (v_current_status = 'new' and p_new_status in ('accepted', 'rejected'))
    or (v_current_status = 'accepted' and p_new_status = 'preparing')
    or (v_current_status = 'preparing' and p_new_status = 'ready')
    or (v_current_status = 'ready' and v_fulfillment = 'Takeaway' and p_new_status = 'completed')
    or (v_current_status = 'ready' and v_fulfillment = 'Delivery' and p_new_status = 'out_for_delivery')
    or (v_current_status = 'out_for_delivery' and v_fulfillment = 'Delivery' and p_new_status = 'completed')
  ) then
    raise exception 'This order cannot move from % to %.', v_current_status, p_new_status;
  end if;

  update public.orders
    set status = p_new_status,
        delivery_address_checked_at = case
          when v_fulfillment = 'Delivery' and v_current_status = 'new' and p_new_status = 'accepted'
            then pg_catalog.clock_timestamp()
          else delivery_address_checked_at
        end
    where id = p_order_id
    returning status into v_updated_status;

  return v_updated_status;
end;
$$;

create or replace function public.staff_update_order_status(
  p_order_id uuid,
  p_new_status text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.staff_update_order_status(p_order_id, p_new_status, false);
end;
$$;

revoke all on function public.place_order(uuid, text, text, text, text, numeric, jsonb, text, text, numeric, numeric, text)
  from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, text, text, numeric, jsonb, text, text, numeric, numeric, text)
  to anon, authenticated;

revoke all on function public.place_order(uuid, text, text, text, text, numeric, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, text, text, numeric, jsonb, text)
  to anon, authenticated;

revoke all on function public.place_order(uuid, text, text, text, text, numeric, jsonb)
  from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, text, text, numeric, jsonb)
  to anon, authenticated;

revoke all on function public.staff_update_order_status(uuid, text, boolean) from public, anon;
grant execute on function public.staff_update_order_status(uuid, text, boolean) to authenticated;
revoke all on function public.staff_update_order_status(uuid, text) from public, anon;
grant execute on function public.staff_update_order_status(uuid, text) to authenticated;

commit;
