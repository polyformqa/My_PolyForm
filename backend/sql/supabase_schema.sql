-- POLYFORM Supabase schema
-- Run this script in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_short_code text not null unique,
  created_at timestamptz not null default now(),
  status text not null check (status in ('NEW', 'REVIEWING', 'QUOTED', 'APPROVED', 'IN_PRINT', 'READY', 'DELIVERED', 'CANCELED')),
  customer_email text not null,
  customer_whatsapp text not null,
  quantity integer not null check (quantity > 0),
  material text not null,
  infill_percent integer not null check (infill_percent in (20, 50, 100)),
  color text not null,
  notes text,
  file_original_name text not null,
  file_storage_path text not null,
  computed_dimensions_x numeric,
  computed_dimensions_y numeric,
  computed_dimensions_z numeric,
  computed_volume numeric,
  estimated_weight_g numeric,
  estimated_price_qar numeric,
  quoted_price_qar numeric,
  internal_notes text,
  last_updated_at timestamptz not null default now()
);

create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_material on public.orders(material);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_email on public.orders(customer_email);
create index if not exists idx_orders_whatsapp on public.orders(customer_whatsapp);

create table if not exists public.inventory (
  id bigint generated always as identity primary key,
  item_type text not null check (item_type in ('material', 'color')),
  item_name text not null,
  available boolean not null default true,
  updated_at timestamptz not null default now(),
  unique(item_type, item_name)
);

create index if not exists idx_inventory_type on public.inventory(item_type);

alter table public.orders enable row level security;
alter table public.inventory enable row level security;

-- Public quote APIs should route through backend with service role.
-- Keep table access restricted from public clients unless you add explicit policies.