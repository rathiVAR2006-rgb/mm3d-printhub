create table public.users (
  id uuid primary key references auth.users on delete cascade,
  name text, email text, phone text,
  role text not null default 'customer' check (role in ('customer','admin'))
);
create table public.products (
  id bigint generated always as identity primary key,
  product_name text not null, description text,
  price numeric not null, material text, image_url text
);
create table public.custom_models (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.users,
  model_name text, file_url text, material text,
  estimated_price numeric, created_at timestamptz default now()
);
create table public.orders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.users,
  product_id bigint references public.products,
  custom_model_id bigint references public.custom_models,
  material text, quantity int not null check (quantity > 0),
  total_price numeric not null,
  order_status text not null default 'Placed',
  created_at timestamptz default now()
);

-- signup aana udane users table-la row
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, name, email, phone)
  values (new.id, new.raw_user_meta_data->>'name', new.email,
          new.raw_user_meta_data->>'phone');
  return new;
end $$;
create trigger on_signup after insert on auth.users
for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from public.users
    where id = auth.uid() and role = 'admin')
$$;

alter table public.users enable row level security;
alter table public.products enable row level security;
alter table public.custom_models enable row level security;
alter table public.orders enable row level security;

revoke all on public.users, public.products,
  public.custom_models, public.orders from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, update (name, phone) on public.users to authenticated;
grant select, insert, delete on public.custom_models to authenticated;
grant select, insert, update on public.orders to authenticated;

create policy p1 on public.users for select using (id = auth.uid() or public.is_admin());
create policy p2 on public.users for update using (id = auth.uid());
create policy p3 on public.products for select using (true);
create policy p4 on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy p5 on public.custom_models for select using (user_id = auth.uid() or public.is_admin());
create policy p6 on public.custom_models for insert with check (user_id = auth.uid());
create policy p7 on public.custom_models for delete using (user_id = auth.uid());
create policy p8 on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy p9 on public.orders for insert with check (
  user_id = auth.uid() and order_status = 'Placed'
  and (custom_model_id is null or exists (select 1 from public.custom_models m
       where m.id = custom_model_id and m.user_id = auth.uid())));
create policy p10 on public.orders for update using (public.is_admin());

insert into public.products (product_name, description, price, material)
values
('Phone Stand', 'Desk phone holder', 199, 'PLA'),
('Gear Keychain', 'Rotating gear keychain', 99, 'PETG'),
('Pen Holder', 'Hexagon pen stand', 249, 'ABS');

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true);

create policy "admin upload images" on storage.objects
for insert to authenticated
with check (bucket_id = 'product-images' and public.is_admin());

insert into storage.buckets (id, name, public)
values ('models', 'models', false);

create policy "upload own models" on storage.objects
for insert to authenticated
with check (bucket_id = 'models'
  and (storage.foldername(name))[1] = auth.uid()::text);

create policy "read own or admin models" on storage.objects
for select to authenticated
using (bucket_id = 'models'
  and ((storage.foldername(name))[1] = auth.uid()::text
       or public.is_admin()));

create function public.set_order_price() returns trigger
language plpgsql set search_path = '' as $$
declare unit numeric; mat text;
begin
  if new.product_id is not null then
    select price, material into unit, mat
    from public.products where id = new.product_id;
  else
    select estimated_price, material into unit, mat
    from public.custom_models where id = new.custom_model_id;
  end if;
  new.total_price := unit * new.quantity;
  new.material := mat;
  return new;
end $$;

create trigger order_price before insert on public.orders
for each row execute function public.set_order_price();