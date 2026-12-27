begin;

create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now()
);

alter table public.staff_members enable row level security;
alter table public.orders enable row level security;
alter table public.menu_items enable row level security;

revoke all on table public.staff_members from public, anon, authenticated;
revoke all on table public.orders from public, anon, authenticated;
revoke all privileges (
  id, request_id, customer_name, customer_phone, fulfillment,
  delivery_address, items, subtotal, status, created_at
) on table public.orders from public, anon, authenticated;
grant select on table public.orders to authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.menu_items from public, anon, authenticated;
revoke update (
  id, name, price, category, veg, must_try, description, image_url,
  is_available, sort_order, created_at
) on table public.menu_items from public, anon, authenticated;
grant select on table public.menu_items to anon, authenticated;
grant update (is_available) on table public.menu_items to authenticated;

create or replace function public.is_approved_staff()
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
  );
$$;

revoke all on function public.is_approved_staff() from public, anon;
grant execute on function public.is_approved_staff() to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_catalog.pg_policies as p
    where p.schemaname = 'public'
      and p.tablename = 'orders'
      and p.policyname <> 'approved_staff_read_orders'
      and p.cmd in ('SELECT', 'ALL')
      and exists (
        select 1
        from pg_catalog.unnest(p.roles) as granted_role(role_name)
        where granted_role.role_name::text in ('anon', 'authenticated', 'public')
      )
  ) then
    raise exception 'Unexpected orders read policy found. Review it before applying the staff access migration.';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_policies as p
    where p.schemaname = 'public'
      and p.tablename = 'menu_items'
      and p.policyname <> 'approved_staff_update_menu_availability'
      and p.cmd in ('UPDATE', 'ALL')
      and exists (
        select 1
        from pg_catalog.unnest(p.roles) as granted_role(role_name)
        where granted_role.role_name::text in ('anon', 'authenticated', 'public')
      )
  ) then
    raise exception 'Unexpected menu update policy found. Review it before applying staff availability permissions.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'orders'
      and policyname = 'approved_staff_read_orders'
  ) then
    create policy approved_staff_read_orders
      on public.orders
      for select
      to authenticated
      using ((select public.is_approved_staff()));
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'menu_items'
      and policyname = 'approved_staff_read_all_menu_items'
  ) then
    create policy approved_staff_read_all_menu_items
      on public.menu_items
      for select
      to authenticated
      using ((select public.is_approved_staff()));
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'menu_items'
      and policyname = 'approved_staff_update_menu_availability'
  ) then
    create policy approved_staff_update_menu_availability
      on public.menu_items
      for update
      to authenticated
      using ((select public.is_approved_staff()))
      with check ((select public.is_approved_staff()));
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.orders'::regclass
      and conname = 'orders_status_allowed'
  ) then
    alter table public.orders
      add constraint orders_status_allowed
      check (status in ('new', 'accepted', 'rejected', 'preparing', 'ready', 'completed'))
      not valid;
  end if;
end
$$;

create or replace function public.staff_list_orders()
returns setof public.orders
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_approved_staff(), false) then
    raise exception 'Only approved staff can view orders.' using errcode = '42501';
  end if;

  return query
    select order_row.*
    from public.orders as order_row
    order by order_row.created_at desc
    limit 100;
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
declare
  v_current_status text;
  v_updated_status text;
begin
  if not coalesce(public.is_approved_staff(), false) then
    raise exception 'Only approved staff can update orders.' using errcode = '42501';
  end if;

  if p_order_id is null
     or p_new_status is null
     or p_new_status not in ('accepted', 'rejected', 'preparing', 'ready', 'completed') then
    raise exception 'The requested order status is invalid.';
  end if;

  select status
    into v_current_status
    from public.orders
    where id = p_order_id
    for update;

  if not found then
    raise exception 'The order could not be found.';
  end if;

  if not (
    (v_current_status = 'new' and p_new_status in ('accepted', 'rejected'))
    or (v_current_status = 'accepted' and p_new_status = 'preparing')
    or (v_current_status = 'preparing' and p_new_status = 'ready')
    or (v_current_status = 'ready' and p_new_status = 'completed')
  ) then
    raise exception 'This order cannot move from % to %.', v_current_status, p_new_status;
  end if;

  update public.orders
    set status = p_new_status
    where id = p_order_id
    returning status into v_updated_status;

  return v_updated_status;
end;
$$;

revoke all on function public.staff_list_orders() from public, anon;
grant execute on function public.staff_list_orders() to authenticated;
revoke all on function public.staff_update_order_status(uuid, text) from public, anon;
grant execute on function public.staff_update_order_status(uuid, text) to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    execute 'alter publication supabase_realtime add table public.orders';
  end if;
end
$$;

do $$
begin
  if pg_catalog.has_table_privilege('anon', 'public.orders', 'SELECT') then
    raise exception 'Visitor access check failed: anon can select from public.orders.';
  end if;

  if pg_catalog.has_column_privilege('authenticated', 'public.orders', 'status', 'UPDATE') then
    raise exception 'Staff access check failed: order status can be updated directly instead of through its guarded function.';
  end if;

  if not (
    select relrowsecurity
    from pg_catalog.pg_class
    where oid = 'public.orders'::regclass
  ) then
    raise exception 'Visitor access check failed: row level security is not enabled on public.orders.';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_policies as p
    where p.schemaname = 'public'
      and p.tablename = 'orders'
      and p.cmd in ('SELECT', 'ALL')
      and exists (
        select 1
        from pg_catalog.unnest(p.roles) as granted_role(role_name)
        where granted_role.role_name::text in ('anon', 'public')
      )
  ) then
    raise exception 'Visitor access check failed: public.orders has a visitor read policy.';
  end if;
end
$$;

commit;
