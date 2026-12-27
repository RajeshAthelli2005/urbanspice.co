create table if not exists public.menu_items (
  id text primary key,
  name text not null,
  price numeric(10, 2) not null check (price > 0),
  category text not null,
  veg boolean not null,
  must_try boolean not null default false,
  description text not null,
  image_url text not null,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  customer_name text not null,
  customer_phone text not null,
  fulfillment text not null check (fulfillment in ('Takeaway', 'Delivery')),
  delivery_address text,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  subtotal numeric(10, 2) not null check (subtotal > 0),
  status text not null default 'new',
  created_at timestamptz not null default now(),
  constraint delivery_address_required check (
    fulfillment <> 'Delivery' or nullif(btrim(delivery_address), '') is not null
  )
);

alter table public.menu_items enable row level security;
alter table public.orders enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'menu_items'
      and policyname = 'Anyone can view available menu items'
  ) then
    execute 'create policy "Anyone can view available menu items" on public.menu_items for select to anon, authenticated using (is_available)';
  end if;
end
$$;

grant select on public.menu_items to anon, authenticated;
revoke all on public.orders from public, anon, authenticated;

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
declare
  v_line jsonb;
  v_item_id text;
  v_quantity integer;
  v_menu_item record;
  v_order_items jsonb := '[]'::jsonb;
  v_subtotal numeric(10, 2) := 0;
  v_order_id uuid;
begin
  if p_request_id is null then
    raise exception 'Order request is invalid.';
  end if;

  if nullif(pg_catalog.btrim(p_customer_name), '') is null
     or pg_catalog.char_length(pg_catalog.btrim(p_customer_name)) > 100 then
    raise exception 'Enter a valid customer name.';
  end if;

  if pg_catalog.char_length(coalesce(p_customer_phone, '')) > 30
     or pg_catalog.regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g') !~ '^[0-9]{7,15}$' then
    raise exception 'Enter a valid phone number.';
  end if;

  if p_fulfillment is null or p_fulfillment not in ('Takeaway', 'Delivery') then
    raise exception 'Choose a valid order type.';
  end if;

  if p_fulfillment = 'Delivery'
     and (nullif(pg_catalog.btrim(p_delivery_address), '') is null
       or pg_catalog.char_length(pg_catalog.btrim(p_delivery_address)) > 500) then
    raise exception 'Enter a valid delivery address.';
  end if;

  if p_items is null or pg_catalog.jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Your cart is invalid.';
  end if;

  if pg_catalog.jsonb_array_length(p_items) < 1
     or pg_catalog.jsonb_array_length(p_items) > 30 then
    raise exception 'Your cart is empty or contains too many items.';
  end if;

  select id
    into v_order_id
    from public.orders
    where request_id = p_request_id;

  if found then
    return (
      select pg_catalog.jsonb_build_object('order_id', id, 'subtotal', subtotal)
      from public.orders
      where id = v_order_id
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

  insert into public.orders (
    request_id,
    customer_name,
    customer_phone,
    fulfillment,
    delivery_address,
    items,
    subtotal
  )
  values (
    p_request_id,
    pg_catalog.btrim(p_customer_name),
    pg_catalog.btrim(p_customer_phone),
    p_fulfillment,
    case when p_fulfillment = 'Delivery' then pg_catalog.btrim(p_delivery_address) else null end,
    v_order_items,
    v_subtotal
  )
  on conflict (request_id) do nothing
  returning id into v_order_id;

  if v_order_id is null then
    select id
      into v_order_id
      from public.orders
      where request_id = p_request_id;
  end if;

  return (
    select pg_catalog.jsonb_build_object('order_id', id, 'subtotal', subtotal)
    from public.orders
    where id = v_order_id
  );
end;
$$;

revoke all on function public.place_order(uuid, text, text, text, text, numeric, jsonb) from public;
grant execute on function public.place_order(uuid, text, text, text, text, numeric, jsonb) to anon, authenticated;

insert into public.menu_items (
  id, name, price, category, veg, description, image_url, must_try, sort_order
)
values
  ('veg-roll', 'Veg Roll', 89, 'Veg Rollz', true, 'A crisp, flavour-packed roll with fresh vegetables.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', false, 1),
  ('veg-cheese-roll', 'Veg Cheese Roll', 89, 'Veg Rollz', true, 'Vegetable filling finished with creamy cheese.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', false, 2),
  ('plain-cheese-roll', 'Plain Cheese Roll', 89, 'Veg Rollz', true, 'Classic cheese-filled roll with bold seasoning.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', false, 3),
  ('veg-manchurian-roll', 'Veg Manchurian Roll', 99, 'Veg Rollz', true, 'Manchurian-style vegetables rolled for a punchy bite.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', false, 4),
  ('paneer-tikka-roll', 'Paneer Tikka Roll', 99, 'Veg Rollz', true, 'Spiced paneer tikka wrapped in a warm roll.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', true, 5),
  ('tangy-paneer-roll', 'Tangy Paneer Roll', 99, 'Veg Rollz', true, 'Paneer with a bright, tangy house-style flavour.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', false, 6),
  ('harabhara-kabab-roll', 'Harabhara Kabab Roll', 109, 'Veg Rollz', true, 'Green kabab, herbs and fresh vegetables in every roll.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', false, 7),
  ('lebanese-falafel-roll', 'Lebanese Falafel Roll', 109, 'Veg Rollz', true, 'Crispy falafel-inspired filling with Mediterranean notes.', 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=82', true, 8),
  ('egg-roll', 'Egg Roll', 99, 'Non Veg Rollz', false, 'A satisfying egg roll with fresh vegetables.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', false, 9),
  ('double-egg-roll', 'Double Egg Roll', 109, 'Non Veg Rollz', false, 'Double egg goodness in a crisp, warm wrap.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', false, 10),
  ('chicken-tikka-roll', 'Chicken Tikka Roll', 109, 'Non Veg Rollz', false, 'Smoky chicken tikka wrapped with fresh toppings.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', true, 11),
  ('chettinad-chicken-roll', 'Chettinad Chicken Roll', 109, 'Non Veg Rollz', false, 'Chicken with aromatic Chettinad-style spices.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', true, 12),
  ('hyderabadi-chicken-roll', 'Hyderabadi Chicken Roll', 109, 'Non Veg Rollz', false, 'Bold local flavour inspired by Hyderabad.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', false, 13),
  ('chilli-chicken-roll', 'Chilli Chicken Roll', 109, 'Non Veg Rollz', false, 'Spicy chilli chicken in a crisp roll.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', false, 14),
  ('crispy-chicken-roll', 'Crispy Chicken Roll', 119, 'Non Veg Rollz', false, 'Crunchy chicken with sauces and fresh garnishes.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', false, 15),
  ('chicken-seekh-kebab-roll', 'Chicken Seekh Kebab Roll', 119, 'Non Veg Rollz', false, 'Juicy seekh kebab rolled with vibrant accompaniments.', 'https://images.unsplash.com/photo-1626776876729-bab4369a5a5a?auto=format&fit=crop&w=900&q=82', true, 16),
  ('corn-fried-momo', 'Corn Fried Momo', 129, 'Veg Momo', true, 'Crispy fried momos filled with sweet corn.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 17),
  ('veg-schezwan-fried-momo', 'Veg Schezwan Fried Momo', 129, 'Veg Momo', true, 'Crunchy vegetable momos tossed in Schezwan flavour.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', true, 18),
  ('paneer-tikka-fried-momo', 'Paneer Tikka Fried Momo', 129, 'Veg Momo', true, 'Paneer tikka filling with a crisp fried finish.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', true, 19),
  ('mushroom-fried-momo', 'Mushroom Fried Momo', 129, 'Veg Momo', true, 'Savory mushroom filling in a crunchy shell.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 20),
  ('pizza-fried-momo', 'Pizza Fried Momo', 139, 'Veg Momo', true, 'A fusion momo with cheesy pizza-style flavour.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 21),
  ('mix-veg-kurkure-fried-momo', 'Mix Veg Kurkure Fried Momo', 149, 'Veg Momo', true, 'Mixed vegetable momos with an extra-crunchy coating.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 22),
  ('butter-chicken-fried-momo', 'Butter Chicken Fried Momo', 129, 'Non Veg Momo', false, 'Creamy butter chicken flavour in a crispy momo.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', true, 23),
  ('chicken-cheese-fried-momo', 'Chicken Cheese Fried Momo', 129, 'Non Veg Momo', false, 'Chicken and cheese in a golden fried shell.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', true, 24),
  ('chicken-schezwan-fried-momo', 'Chicken Schezwan Fried Momo', 129, 'Non Veg Momo', false, 'Chicken momos tossed with a spicy Schezwan kick.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', true, 25),
  ('chicken-barbeque-fried-momo', 'Chicken Barbeque Fried Momo', 139, 'Non Veg Momo', false, 'Smoky barbeque chicken wrapped in a crispy momo.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 26),
  ('chicken-peri-peri-fried-momo', 'Chicken Peri Peri Fried Momo', 139, 'Non Veg Momo', false, 'Chicken momos with lively peri peri seasoning.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 27),
  ('chicken-kurkure-fried-momo', 'Chicken Kurkure Fried Momo', 149, 'Non Veg Momo', false, 'Chicken momos coated for maximum crunch.', 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=82', false, 28),
  ('veg-grill-sandwich', 'Veg Grill Sandwich', 99, 'Veg Sandwich', true, 'Grilled vegetables and sauces in toasted bread.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 29),
  ('veg-cheese-grill-sandwich', 'Veg Cheese Grill Sandwich', 99, 'Veg Sandwich', true, 'A warm grilled sandwich packed with vegetables and cheese.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 30),
  ('veg-manchurian-grill-sandwich', 'Veg Manchurian Grill Sandwich', 99, 'Veg Sandwich', true, 'Manchurian-style vegetable filling in grilled bread.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 31),
  ('paneer-tikka-grill-sandwich', 'Paneer Tikka Grill Sandwich', 109, 'Veg Sandwich', true, 'Spiced paneer tikka pressed between toasted bread.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 32),
  ('tangy-paneer-grill-sandwich', 'Tangy Paneer Grill Sandwich', 109, 'Veg Sandwich', true, 'Tangy paneer filling with crisp toasted edges.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 33),
  ('veg-club-grill-sandwich', 'Veg Club Grill Sandwich', 119, 'Veg Sandwich', true, 'A hearty club-style vegetarian grilled sandwich.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 34),
  ('egg-grill-sandwich', 'Egg Grill Sandwich', 99, 'Non Veg Sandwich', false, 'Grilled egg sandwich with savoury seasoning.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 35),
  ('chicken-tikka-sandwich', 'Chicken Tikka Sandwich', 109, 'Non Veg Sandwich', false, 'Tender chicken tikka in crisp grilled bread.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 36),
  ('chettinad-chicken-sandwich', 'Chettinad Chicken Sandwich', 109, 'Non Veg Sandwich', false, 'Aromatic Chettinad chicken in a toasted sandwich.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 37),
  ('kadai-chicken-sandwich', 'Kadai Chicken Sandwich', 109, 'Non Veg Sandwich', false, 'Kadai-spiced chicken with grilled bread.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 38),
  ('hyderabadi-chicken-sandwich', 'Hyderabadi Chicken Sandwich', 109, 'Non Veg Sandwich', false, 'Bold Hyderabad-inspired chicken filling.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 39),
  ('chicken-club-sandwich', 'Chicken Club Sandwich', 119, 'Non Veg Sandwich', false, 'A generous club sandwich with chicken filling.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=900&q=82', false, 40),
  ('classic-salted-fries', 'Classic Salted French Fries', 89, 'French Fries', true, 'Golden crisp fries with classic salt.', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=82', false, 41),
  ('peri-peri-fries', 'Peri Peri French Fries', 99, 'French Fries', true, 'Crispy fries tossed in lively peri peri seasoning.', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=82', false, 42),
  ('peri-peri-cheesy-fries', 'Peri Peri Cheesy French Fries', 119, 'French Fries', true, 'Peri peri fries finished with creamy cheese.', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=82', true, 43),
  ('classic-salted-twister', 'Classic Salted Twister', 99, 'Potato Twisters', true, 'Crisp spiral potato with classic seasoning.', 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=900&q=82', false, 44),
  ('peri-peri-twister', 'Peri Peri Twister', 109, 'Potato Twisters', true, 'A crunchy potato twister with peri peri spice.', 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=900&q=82', false, 45),
  ('cheesy-peri-peri-twister', 'Cheesy Peri Peri Twister', 119, 'Potato Twisters', true, 'Spiral potato twister topped with peri peri and cheese.', 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=900&q=82', true, 46),
  ('extra-cheese', 'Extra Cheese', 20, 'Extras', true, 'An extra helping of cheese.', 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=900&q=82', false, 47),
  ('extra-egg', 'Extra Egg', 20, 'Extras', false, 'Add an extra egg to your order.', 'https://images.unsplash.com/photo-1505253758473-96b7015fcd40?auto=format&fit=crop&w=900&q=82', false, 48)
on conflict (id) do nothing;
