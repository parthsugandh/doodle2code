-- What chat apps show when somebody sends the link: a picture of the first slide, and what it is about.
-- The picture is in files/<user>/cards/<website>-<print>.jpg. A new picture gets a new name.
alter table public.shares add column picture text check (
  picture ~ '^[0-9a-f-]{36}-[0-9a-f]{12}\.jpg$' and left(picture, 36) = website::text
);
alter table public.shares add column about text check (length(about) <= 200);
grant insert (picture, about), update (picture, about) on public.shares to authenticated;

alter policy "Add your own files" on storage.objects
with check (
  bucket_id = 'files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] in ('pictures', 'fonts', 'cards')
  and (select private.has_room())
);

/* Whether a file belongs to a website that is shared right now, or is the picture of its link. */
create or replace function private.is_shared(path text) returns boolean
language sql stable security definer cost 10000 set search_path = '' as $$
  select exists (
    select 1 from public.shares s
    join public.websites w on w.id = s.website
    where s.is_on and w.user_id::text = (storage.foldername(path))[1]
      and case (storage.foldername(path))[2]
        when 'cards' then s.picture = storage.filename(path)
        else private.uses_file(w.site, path)
      end
  )
$$;

/* What a chat app may know about a link. The website itself stays out of it. */
create function public.shared_card(link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', w.name, 'about', s.about, 'picture', w.user_id::text || '/cards/' || s.picture)
  from public.shares s
  join public.websites w on w.id = s.website
  where s.is_on and (s.key = link or s.short_name = lower(link))
$$;
revoke execute on function public.shared_card(text) from public;
grant execute on function public.shared_card(text) to anon;

-- Your photos and link pictures that nothing uses anymore. New ones stay a day, for a website still on its way.
create or replace function public.unused_pictures() returns setof text
language sql stable security invoker set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'files'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and o.created_at < now() - interval '1 day'
    and case (storage.foldername(o.name))[2]
      when 'pictures' then not exists (
        select 1 from public.websites w
        where w.user_id = (select auth.uid()) and position(storage.filename(o.name) in w.site::text) > 0
      )
      when 'cards' then not exists (select 1 from public.shares s where s.picture = storage.filename(o.name))
      else false
    end
$$;
