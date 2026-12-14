ALTER TABLE public.profiles
    DROP CONSTRAINT profiles_role_check,
    ADD CONSTRAINT profiles_role_check
        CHECK (role IN ('user', 'admin', 'moderator', 'banned'));

CREATE FUNCTION public.forum_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT CASE
        WHEN EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE auth_user_id = (event ->> 'user_id')::uuid
              AND role = 'banned'
        ) THEN '{"error": {"http_code": 403, "message": "Account is banned"}}'::jsonb
        ELSE jsonb_build_object('claims', event -> 'claims')
    END;
$$;

REVOKE EXECUTE ON FUNCTION public.forum_access_token_hook(jsonb)
    FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.forum_access_token_hook(jsonb)
    TO supabase_auth_admin;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT SELECT (auth_user_id, role) ON public.profiles TO supabase_auth_admin;

CREATE POLICY profiles_auth_hook_read_banned ON public.profiles
    FOR SELECT TO supabase_auth_admin USING (role = 'banned');
