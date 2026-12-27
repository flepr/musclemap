-- MuscleMap Admin : date de la dernière séance de chaque compte (demande de Fabien, 27 déc. 2026).
-- Tri : séance la plus récente d'abord ; comptes sans séance ensuite, par date d'inscription (la plus récente d'abord).
-- Toujours aucun muscle ni aucune autre date de séance d'une personne.
drop function public.admin_users();
create function public.admin_users()
returns table (
  id uuid, email text, name text, provider text, created_at timestamptz, last_sign_in_at timestamptz,
  last_open timestamptz, sessions integer, migrated boolean, is_admin boolean, last_session timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select a.id, a.email::text,
           coalesce(a.raw_user_meta_data->>'full_name', a.raw_user_meta_data->>'name')::text,
           (a.raw_app_meta_data->>'provider')::text,
           a.created_at, a.last_sign_in_at, d.updated_at,
           coalesce(jsonb_array_length(d.data->'sessions'), 0)::int,
           coalesce(s.first_dt < a.created_at - interval '1 day', false),
           exists (select 1 from private.admins p where p.user_id = a.id),
           s.last_dt
      from auth.users a
      left join public.user_data d on d.user_id = a.id
      left join lateral (
        select min((x->>'datetime')::timestamptz) as first_dt, max((x->>'datetime')::timestamptz) as last_dt
          from jsonb_array_elements(coalesce(d.data->'sessions', '[]'::jsonb)) x
      ) s on true
     order by s.last_dt desc nulls last, a.created_at desc;
end;
$$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
