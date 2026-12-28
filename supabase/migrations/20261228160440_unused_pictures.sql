-- Your photos that none of your websites use anymore. New ones stay a day, for a website still on its way.
create function public.unused_pictures() returns setof text
language sql stable security invoker set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'files'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and (storage.foldername(o.name))[2] = 'pictures'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.websites w
      where w.user_id = (select auth.uid()) and position(storage.filename(o.name) in w.site::text) > 0
    )
$$;
revoke execute on function public.unused_pictures() from public, anon;
grant execute on function public.unused_pictures() to authenticated;
