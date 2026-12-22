BEGIN;
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 150),
  title varchar(120) NOT NULL CHECK (length(trim(title)) > 0),
  excerpt varchar(240) NOT NULL DEFAULT '',
  body text NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 20000),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS blog_posts_published_idx ON public.blog_posts (published_at DESC) WHERE published_at IS NOT NULL;
COMMIT;
