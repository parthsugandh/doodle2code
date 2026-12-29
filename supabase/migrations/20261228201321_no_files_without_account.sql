-- A login still works for a while after the account is deleted. Another device must not add files by then.
create or replace function private.has_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u where u.id = (select auth.uid()))
    and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 104857600 and count(*) < 500
  from storage.objects o
  where o.bucket_id = 'files' and (storage.foldername(o.name))[1] = (select auth.uid())::text
$$;
