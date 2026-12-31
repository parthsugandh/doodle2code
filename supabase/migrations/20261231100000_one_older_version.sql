-- One older version for each website is enough: how it was the last time you stopped, or just before a lot went.
delete from public.versions v
using public.versions newer
where newer.website = v.website and newer.saved_at > v.saved_at;

alter table public.versions drop column id, drop column slides;
alter table public.versions drop constraint versions_website_saved_at_key;
alter table public.versions add primary key (website);

create or replace function private.keep_version(old_one public.websites) returns void
language sql security definer set search_path = '' as $$
  insert into public.versions (website, saved_at, site)
  values (old_one.id, old_one.updated_at, old_one.site)
  on conflict (website) do update set saved_at = excluded.saved_at, site = excluded.site
$$;

/*
 * Whether how it was takes the place of the older version: you were away for ten minutes, or a lot is gone at
 * once. When you delete one thing after the other, how it was before the first of them stays.
 */
create or replace function private.after_website_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  latest timestamptz;
begin
  if old.site = new.site then
    return null;
  end if;
  select v.saved_at into latest from public.versions v where v.website = old.id;
  if latest >= old.updated_at then
    return null;
  end if;
  if now() - old.updated_at >= interval '10 minutes'
    or (
      old.updated_at - coalesce(latest, '-infinity') >= interval '10 minutes'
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
