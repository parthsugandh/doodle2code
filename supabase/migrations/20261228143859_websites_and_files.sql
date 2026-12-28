-- Everyone's websites, and the photos and fonts in them. Each person can only reach their own.

create schema if not exists private; -- not reachable from the internet

create table public.websites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'My website' check (char_length(name) between 1 and 80),
  site jsonb not null check (octet_length(site::text) < 5000000), -- about 5 MB
  revision integer not null default 1, -- goes up with every save, so two devices never overwrite each other unseen
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index websites_of_user on public.websites (user_id, updated_at desc);

create function private.before_website_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- One at a time for each person, or two at once could both slip under the limit.
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if (select count(*) from public.websites w where w.user_id = new.user_id) >= 50 then
      raise exception 'too many websites' using errcode = 'P0001';
    end if;
  else
    new.revision := old.revision + 1;
    new.updated_at := now();
  end if;
  return new;
end $$;
revoke execute on function private.before_website_change() from public;

create trigger before_website_change before insert or update on public.websites
for each row execute function private.before_website_change();

alter table public.websites enable row level security;
revoke all on public.websites from anon, authenticated;
-- Whose it is and its revision can be read, but never set from outside.
grant select, delete on public.websites to authenticated;
grant insert (id, name, site), update (name, site) on public.websites to authenticated;

create policy "See your own websites" on public.websites
for select to authenticated using (user_id = (select auth.uid()));
create policy "Add your own websites" on public.websites
for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Change your own websites" on public.websites
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete your own websites" on public.websites
for delete to authenticated using (user_id = (select auth.uid()));

-- Photos and fonts: files/<user>/pictures/<name> and files/<user>/fonts/<name>
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 26214400); -- 25 MB each

/* Room for one person, so that nobody can fill up everyone's space. */
create function private.has_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 104857600 and count(*) < 500
  from storage.objects o
  where o.bucket_id = 'files' and (storage.foldername(o.name))[1] = (select auth.uid())::text
$$;
revoke execute on function private.has_room() from public;
grant usage on schema private to authenticated;
grant execute on function private.has_room() to authenticated;

create policy "See your own files" on storage.objects
for select to authenticated
using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Add your own files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] in ('pictures', 'fonts')
  and (select private.has_room())
);
create policy "Delete your own files" on storage.objects
for delete to authenticated
using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
