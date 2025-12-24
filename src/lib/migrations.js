// Export the combined migration SQL so the dashboard can display it for easy copy/paste
export const ALL_MIGRATIONS_SQL = `-- Combined migrations for fashion-inventory
-- (same as db/migrations/ALL_MIGRATIONS.sql)

-- Create categories table
create table if not exists categories (
  id bigserial primary key,
  name text not null unique,
  created_at timestamptz default now()
);

-- Create products table
create table if not exists products (
  id bigserial primary key,
  name text not null,
  description text default '',
  quantity integer default 0,
  bulk_cost numeric default 0,
  sale_per_unit numeric default 0,
  is_discount boolean default false,
  discount_percent numeric default 0,
  category_id bigint references categories(id) on delete set null,
  cover_url text default '',
  gallery jsonb default '[]'::jsonb,
  metadata jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Create orders table
create table if not exists orders (
  id bigserial primary key,
  date date default current_date,
  customer jsonb,
  items jsonb,
  total numeric default 0,
  status text default 'Pending',
  stock_adjusted boolean default false,
  created_at timestamptz default now()
);

-- Create sales table
create table if not exists sales (
  id bigserial primary key,
  order_id bigint,
  product_id bigint,
  name text,
  qty integer default 0,
  amount numeric default 0,
  profit numeric default 0,
  date date default current_date,
  customer jsonb,
  status text default 'Recorded',
  created_at timestamptz default now()
);

-- Create carts table (to persist carts by session key)
create table if not exists carts (
  id bigserial primary key,
  session_key text not null unique,
  items jsonb default '[]',
  updated_at timestamptz default now()
);

-- Create archives/history table (monthly snapshots)
create table if not exists archives (
  id bigserial primary key,
  month text,
  products jsonb,
  sales jsonb,
  total_stock numeric default 0,
  total_value numeric default 0,
  total_revenue numeric default 0,
  total_profit numeric default 0,
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_products_category on products(category_id);
create index if not exists idx_orders_status on orders(status);
create index if not exists idx_sales_product on sales(product_id);
create index if not exists idx_carts_session on carts(session_key);
create index if not exists idx_archives_month on archives(month);

-- RLS policies (see db/migrations/ALL_MIGRATIONS.sql for full list)
`;