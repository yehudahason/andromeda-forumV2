CREATE FUNCTION public.forum_search_text(body text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = pg_catalog
AS $$
  SELECT btrim(regexp_replace(
    regexp_replace(body, '<[^>]*>|&(?:#[0-9]+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);', ' ', 'g'),
    '[[:space:]]+', ' ', 'g'
  ));
$$;

CREATE INDEX threads_forum_search_idx ON public.threads USING gin (
  to_tsvector('simple', title || ' ' || public.forum_search_text(content))
);

CREATE INDEX replies_forum_search_idx ON public.replies USING gin (
  to_tsvector('simple', public.forum_search_text(post))
);
