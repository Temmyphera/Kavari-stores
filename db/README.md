Supabase setup for Fashion Inventory

1) Create tables
- Open your Supabase project -> SQL Editor -> paste and run `db/migrations/supabase_setup.sql`.

2) Create a storage bucket for product images
- In Supabase console -> Storage -> Create a new bucket named `product-images` (public or set appropriate policies).

3) Environment variables
- Ensure `.env` contains `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (already present in project example).

4) Notes
- Products table includes `cover_url` and `gallery` (JSON array of URLs).
- The client uploads image files to `product-images` and stores public URLs in the product records.
- For production, configure Row Level Security policies as needed.

5) Row Level Security (recommended)
- I added `db/migrations/rls_policies.sql` to enable sensible RLS policies:
  - `products`, `categories`, `sales`, `archives` — write access only to authenticated users (admins)
  - `orders` — anyone can create orders (customers), only authenticated users may update/delete
  - `carts` — public upsert/read for session-based carts (so visitors can keep carts without signing in)
- Run `db/migrations/rls_policies.sql` in the Supabase SQL editor.

6) Admin user
- Create an admin user via the Supabase Auth -> Users panel (email + password). Use that email to sign in via the app's admin login at `/admin`.

7) Storage bucket
- For simple public product images, make the `product-images` bucket public (so images are publicly readable). For uploads, prefer requiring authenticated users to upload (bucket policy) so only admins can upload images.

If you want, I can: (A) add a small admin onboarding script to create an admin user (requires service role key), or (B) guide you through creating the admin user in the Supabase Console.

