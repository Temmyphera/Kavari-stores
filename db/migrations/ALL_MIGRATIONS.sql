-- Combined migrations for fashion-inventory
-- Run this in Supabase SQL editor (Project -> SQL editor -> New query)

-- -------------------------------
-- Schema: create tables
-- -------------------------------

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
  updated_at timestamptz default now(),
  colors jsonb default '[]'::jsonb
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
create index if not exists idx_products_colors on public.products using gin (colors);

-- -------------------------------
-- RLS policies
-- -------------------------------

-- Enable RLS and create sensible policies

-- PRODUCTS: public read, authenticated write
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products_select_public" ON products FOR SELECT USING (true);
CREATE POLICY "products_insert_auth" ON products FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "products_update_auth" ON products FOR UPDATE USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "products_delete_auth" ON products FOR DELETE USING (auth.role() = 'authenticated');

-- CATEGORIES: public read, authenticated write
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "categories_select_public" ON categories FOR SELECT USING (true);
CREATE POLICY "categories_insert_auth" ON categories FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "categories_update_auth" ON categories FOR UPDATE USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "categories_delete_auth" ON categories FOR DELETE USING (auth.role() = 'authenticated');

-- ORDERS: anyone can create orders; only authenticated can update/delete
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_insert_public" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "orders_select_public" ON orders FOR SELECT USING (true);
CREATE POLICY "orders_update_auth" ON orders FOR UPDATE USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "orders_delete_auth" ON orders FOR DELETE USING (auth.role() = 'authenticated');

-- SALES: public read, authenticated write
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sales_select_public" ON sales FOR SELECT USING (true);
CREATE POLICY "sales_insert_auth" ON sales FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "sales_update_auth" ON sales FOR UPDATE USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "sales_delete_auth" ON sales FOR DELETE USING (auth.role() = 'authenticated');

-- CARTS: allow public upsert (session-based) and select
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "carts_select_public" ON carts FOR SELECT USING (true);
CREATE POLICY "carts_upsert_public" ON carts FOR INSERT WITH CHECK (true);
CREATE POLICY "carts_update_public" ON carts FOR UPDATE USING (true) WITH CHECK (true);

-- ARCHIVES: admin-only
ALTER TABLE archives ENABLE ROW LEVEL SECURITY;
CREATE POLICY "archives_select_auth" ON archives FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "archives_insert_auth" ON archives FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "archives_delete_auth" ON archives FOR DELETE USING (auth.role() = 'authenticated');

-- Note: Run the above in Supabase SQL editor; after enabling auth-based policies, make sure you have an admin user created and sign in via the app.
