How to apply migrations to your Supabase project

If you don't know how to apply migrations in Supabase, follow these steps. I can't run these commands against your Supabase instance (I don't have your service role key), but these steps will let you apply the schema and RLS policies easily.

1) Open your Supabase project dashboard
   - Go to https://app.supabase.com and select your project.

2) Open the SQL editor
   - In the left sidebar choose "SQL" → "New query".

3) Apply combined migrations
   - Open the file `db/migrations/ALL_MIGRATIONS.sql` in this repo (it contains table creation and recommended RLS policies).
   - Copy the entire file content and paste it into the Supabase SQL editor, then click "Run".

4) Verify tables
   - Go to "Table Editor" and make sure the tables `categories`, `products`, `orders`, `sales`, `carts`, and `archives` are present.

5) Create the storage bucket for product images
   - Go to "Storage" → "Create a new bucket" and name it `product-images`.
   - Make it public-read for easy previewing of images (or configure CORS and signed URLs as preferred).

If you see an error like `ERROR: 42703: column "category_id" does not exist`, run the migration in `db/migrations/add_category_id_to_products.sql` which will add the missing column safely and create `categories` if needed.

6) Create an admin user
   - Go to "Authentication" → "Users" → "New user".
   - Enter an email and password. Use that credential to sign in from your app (Login page).
   - After signing in in the app, re-run the Dashboard "Check connection" and allow write tests.

7) Troubleshooting hints
   - If you still see missing table errors (schema cache), run a simple query in SQL editor like `SELECT * FROM archives LIMIT 1;` to refresh PostgREST schema cache.
   - If write tests fail with RLS errors, ensure the RLS policies in the SQL above applied successfully and that your signed-in user is authenticated when attempting writes.

8) Want me to perform this remotely?
   - I can prepare an automated script that will apply these SQL files using a Supabase service role key, but I cannot run it unless you provide the service role key (do not paste it in chat). If you want that option I can add the script and instructions for you to run it locally with environment variables.

If you'd like, I can also add a small "Copy migration SQL" helper in the Dashboard UI so you can copy the SQL with one click. Let me know if you want me to add that (I'll add it now if you confirm).