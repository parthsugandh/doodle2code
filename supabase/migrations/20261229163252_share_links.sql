-- A link that lets anyone look at one website, without an account. The rest stays closed: whoever
-- does not have the exact link cannot find out which websites are shared, or by whom.
create table public.shares (
  website uuid primary key references public.websites (id) on delete cascade,
  key text not null unique default encode(extensions.gen_random_bytes(12), 'hex'), -- nobody can guess it, and nobody picks it
  is_on boolean not null default true, -- turned off it stays here, so that the same link can come back
  created_at timestamptz not null default now()
);

alter table public.shares enable row level security;
revoke all on public.shares from anon, authenticated;
grant select on public.shares to authenticated;
grant insert (website, is_on), update (website, is_on) on public.shares to authenticated;

create policy "See your own links" on public.shares
for select to authenticated
using (exists (select 1 from public.websites w where w.id = website and w.user_id = (select auth.uid())));
create policy "Share your own websites" on public.shares
for insert to authenticated
with check (exists (select 1 from public.websites w where w.id = website and w.user_id = (select auth.uid())));
create policy "Turn your own links on and off" on public.shares
for update to authenticated
using (exists (select 1 from public.websites w where w.id = website and w.user_id = (select auth.uid())))
with check (exists (select 1 from public.websites w where w.id = website and w.user_id = (select auth.uid())));

/* Whether a website shows this photo, or has words in this font. Fonts are stored as fileOf in fontShelf.ts names them. */
create function private.uses_file(site jsonb, path text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  file text := storage.filename(path);
  font text;
begin
  if (storage.foldername(path))[2] = 'pictures' then
    return position(to_jsonb(file)::text in site::text) > 0;
  elsif (storage.foldername(path))[2] = 'fonts' then
    font := convert_from(decode(translate(file, '-_', '+/') || repeat('=', (4 - length(file) % 4) % 4), 'base64'), 'UTF8');
    return position(to_jsonb('own:' || split_part(font, '|', 1))::text in site::text) > 0;
  end if;
  return false;
exception when others then
  return false; -- not a name that the app gives
end $$;
revoke execute on function private.uses_file(jsonb, text) from public;

/* Whether a file belongs to a website that is shared right now. */
create function private.is_shared(path text) returns boolean
language sql stable security definer cost 10000 set search_path = '' as $$
  select exists (
    select 1 from public.shares s
    join public.websites w on w.id = s.website
    where s.is_on and w.user_id::text = (storage.foldername(path))[1] and private.uses_file(w.site, path)
  )
$$;
revoke execute on function private.is_shared(text) from public;
grant usage on schema private to anon;
grant execute on function private.is_shared(text) to anon;

-- Only opening one file by its full name. Asking for a list gives nothing.
create policy "Open files of a shared website" on storage.objects
for select to anon
using (
  bucket_id = 'files'
  and storage.allow_only_operation('object.get_authenticated')
  and private.is_shared(name)
);

/* The website behind a link, with where its photos are and which fonts it needs. Nothing about whose it is. */
create function public.shared_website(link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name,
    'saved', w.site,
    'folder', w.user_id,
    'fonts', (
      select coalesce(jsonb_agg(storage.filename(o.name)), '[]')
      from storage.objects o
      where o.bucket_id = 'files' and o.name like w.user_id::text || '/fonts/%' and private.uses_file(w.site, o.name)
    )
  )
  from public.shares s
  join public.websites w on w.id = s.website
  where s.key = link and s.is_on
$$;
revoke execute on function public.shared_website(text) from public;
grant execute on function public.shared_website(text) to anon, authenticated;
