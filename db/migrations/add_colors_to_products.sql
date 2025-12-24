-- Add colors column (jsonb) to products table
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS colors jsonb DEFAULT '[]'::jsonb;

-- optional GIN index for JSONB array operations
CREATE INDEX IF NOT EXISTS idx_products_colors ON public.products USING gin (colors);