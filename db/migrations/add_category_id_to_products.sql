-- Migration: ensure categories & add category_id to products
-- Safe (idempotent): creates categories table if missing, then adds category_id column to products

-- Ensure categories exists
create table if not exists categories (
  id bigserial primary key,
  name text not null unique,
  created_at timestamptz default now()
);

-- Add category_id column to products (if not exists) and set up FK
alter table products
  add column if not exists category_id bigint references categories(id) on delete set null;

-- Ensure an index exists for faster lookups
create index if not exists idx_products_category on products(category_id);

-- After running this, refresh the Table Editor or run `SELECT column_name FROM information_schema.columns WHERE table_name='products';` to verify the column exists.
