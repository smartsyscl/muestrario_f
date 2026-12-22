BEGIN;
ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Taller'
    CHECK (category IN ('Taller','Inspiración','Materiales','Guías','Novedades')),
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cover_webp bytea
    CHECK (cover_webp IS NULL OR octet_length(cover_webp) <= 500000);
COMMIT;
