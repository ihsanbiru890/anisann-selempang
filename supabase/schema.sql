create table if not exists public.orders (
  order_code text primary key,
  product_type text not null,
  color text not null,
  graduate_name varchar(60) not null,
  degree varchar(60) not null,
  customer_name varchar(80) not null,
  whatsapp varchar(20) not null,
  quantity smallint not null check (quantity between 1 and 10),
  unit_price integer not null check (unit_price > 0),
  total_price integer not null check (total_price > 0),
  data_consent boolean not null default false check (data_consent),
  created_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx
  on public.orders (created_at desc);

alter table public.orders enable row level security;

grant usage on schema public to service_role;
grant insert on table public.orders to service_role;
