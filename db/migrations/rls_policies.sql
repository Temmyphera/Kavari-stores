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

-- Storage: recommend the bucket be public read; writes require authenticated users (manage via Supabase console)
-- Note: Run the above in Supabase SQL editor; after enabling auth-based policies, make sure you have an admin user created and sign in via the app.
