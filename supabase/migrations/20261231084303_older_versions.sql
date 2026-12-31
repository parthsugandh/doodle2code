-- How your websites were before, so that you can go back. The database keeps these by itself while you work,
-- from every device. They are yours alone: a shared link never shows them.
create table public.versions (
  id bigint generated always as identity primary key,
  website uuid not null references public.websites (id) on delete cascade,
  saved_at timestamptz not null, -- when the website was like this
  slides integer not null,
  site jsonb not null,
  unique (website, saved_at)
);

alter table public.versions enable row level security;
revoke all on public.versions from anon, authenticated;
grant select on public.versions to authenticated; -- nobody can write them, not even the owner

create policy "See your own older versions" on public.versions
for select to authenticated
using (exists (select 1 from public.websites w where w.id = website and w.user_id = (select auth.uid())));

create function private.count_of(part jsonb) returns integer
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(part) = 'array' then jsonb_array_length(part) else 0 end
$$;
revoke execute on function private.count_of(jsonb) from public;

/*
 * Keeps one version, and throws away what is not worth its room: the newest 15 stay, then one an hour for a
 * day, then one a day for a month. All versions of one person together stay under 25 MB.
 */
create function private.keep_version(old_one public.websites) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.versions (website, saved_at, slides, site)
  values (old_one.id, old_one.updated_at, private.count_of(old_one.site #> '{site,slides}'), old_one.site)
  on conflict (website, saved_at) do nothing;

  delete from public.versions v using (
    select a.id,
      row_number() over (order by a.saved_at desc) as place,
      row_number() over (partition by date_trunc('hour', a.saved_at) order by a.saved_at desc) as in_hour,
      row_number() over (partition by date_trunc('day', a.saved_at) order by a.saved_at desc) as in_day
    from public.versions a where a.website = old_one.id
  ) as one
  where v.id = one.id and one.place > 15
    and not (v.saved_at > now() - interval '1 day' and one.in_hour = 1)
    and not (v.saved_at > now() - interval '30 days' and one.in_day = 1);

  delete from public.versions v using (
    select a.id, sum(pg_column_size(a.site)) over (order by a.saved_at desc, a.id desc) as total
    from public.versions a join public.websites w on w.id = a.website
    where w.user_id = old_one.user_id
  ) as one
  where v.id = one.id and one.total > 25000000;
end $$;
revoke execute on function private.keep_version(public.websites) from public;

/*
 * Whether how it was is worth keeping: ten minutes of work since the last one, or you were away for ten minutes,
 * or a lot is gone at once.
 */
create function private.after_website_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  latest timestamptz;
begin
  if old.site = new.site then
    return null;
  end if;
  select max(v.saved_at) into latest from public.versions v where v.website = old.id;
  if latest >= old.updated_at then
    return null;
  end if;
  if old.updated_at - coalesce(latest, old.created_at) >= interval '10 minutes'
    or now() - old.updated_at >= interval '10 minutes'
    or (
      old.updated_at - coalesce(latest, '-infinity') >= interval '1 minute'
      and (
        private.count_of(new.site #> '{site,slides}') < private.count_of(old.site #> '{site,slides}')
        or private.count_of(new.site #> '{site,things}') < private.count_of(old.site #> '{site,things}') - 4
      )
    )
  then
    perform private.keep_version(old);
  end if;
  return null;
exception when others then
  raise warning 'no version kept: %', sqlerrm; -- saving your work always goes first
  return null;
end $$;
revoke execute on function private.after_website_change() from public;

create trigger after_website_change after update of site on public.websites
for each row execute function private.after_website_change();

/* Keeps how your website is right now, for just before you go back to an older version. */
create function public.keep_version(of_website uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mine public.websites;
begin
  select * into mine from public.websites w where w.id = of_website and w.user_id = (select auth.uid());
  if mine.id is null then
    raise exception 'not your website' using errcode = '42501';
  end if;
  perform private.keep_version(mine);
end $$;
revoke execute on function public.keep_version(uuid) from public, anon;
grant execute on function public.keep_version(uuid) to authenticated;

-- The same as before, and now photos stay as long as an older version still shows them.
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
      ) and not exists (
        select 1 from public.versions v
        join public.websites w on w.id = v.website
        where w.user_id = (select auth.uid()) and position(storage.filename(o.name) in v.site::text) > 0
      )
      when 'cards' then not exists (select 1 from public.shares s where s.picture = storage.filename(o.name))
      else false
    end
$$;
