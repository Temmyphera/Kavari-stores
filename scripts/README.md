Image migration

This script helps upload embedded base64 data URLs found in the `products` table to a Supabase Storage `products` bucket and updates the product records to reference the public URLs.

Usage:

1. Ensure `.env.local` contains `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Run in project root:

```bash
# prompt for confirmation
npm run migrate:images

# or run unattended
npm run migrate:images -- --yes
```

The script will list planned changes and ask for confirmation (unless `--yes` is passed). It uploads images and updates the database.

Note: Review the changes in a staging environment before running in production.