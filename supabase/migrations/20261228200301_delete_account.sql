-- Deletes your own account, and with it your websites. Your files have to be gone first, because
-- only the storage service can really delete those; this makes sure none are left behind.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not logged in' using errcode = '42501';
  end if;
  if exists (
    select 1 from storage.objects o
    where o.bucket_id = 'files' and (storage.foldername(o.name))[1] = me::text
  ) then
    raise exception 'files left' using errcode = 'P0001';
  end if;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
