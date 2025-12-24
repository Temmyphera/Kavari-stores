-- Idempotent migration: ensure cover_file is jsonb and migrate existing text values into JSON objects
DO $$
BEGIN
  -- If cover_file column does not exist, add it as jsonb
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='products' AND column_name='cover_file'
  ) THEN
    ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cover_file jsonb DEFAULT '{}'::jsonb;
  ELSE
    -- If cover_file exists but is not jsonb, migrate values safely
    IF (SELECT data_type FROM information_schema.columns
        WHERE table_schema='public' AND table_name='products' AND column_name='cover_file') <> 'jsonb' THEN

      ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cover_file_json jsonb DEFAULT '{}'::jsonb;

      -- Convert existing text cover_file into JSON object { data: <text> }
      UPDATE public.products
      SET cover_file_json = jsonb_build_object('data', cover_file)
      WHERE cover_file IS NOT NULL AND cover_file_json = '{}'::jsonb;

      ALTER TABLE public.products DROP COLUMN IF EXISTS cover_file;
      ALTER TABLE public.products RENAME COLUMN cover_file_json TO cover_file;
    END IF;
  END IF;
END
$$;