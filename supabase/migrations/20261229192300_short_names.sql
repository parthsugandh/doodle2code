-- A short name for a shared website, such as doodle2code.app/parth-bakery. The long link keeps working next to it.
alter table public.shares add column short_name text unique;

alter table public.shares add constraint short_name_is_plain check (
  length(short_name) between 3 and 30
  and short_name ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  and short_name !~ '^[0-9a-f]{24}$' -- or it could be somebody's key
);

-- Names that are pages of ours, may become one, or could make people think that they are with us.
alter table public.shares add constraint short_name_is_not_ours check (
  short_name !~ 'doodle-?2-?code'
  and short_name <> all (array[
    'about', 'abuse', 'account', 'accounts', 'admin', 'api', 'app', 'apps', 'assets', 'auth', 'backup', 'billing', 'blog',
    'careers', 'checkout', 'community', 'contact', 'cookies', 'dashboard', 'developers', 'docs', 'domains', 'download',
    'draw', 'explore', 'export', 'faq', 'favicon', 'feedback', 'files', 'fonts', 'forgot', 'forum', 'gallery', 'guide',
    'help', 'home', 'images', 'index', 'invite', 'jobs', 'learn', 'legal', 'licenses', 'log-in', 'login', 'logout', 'mail',
    'menu', 'new', 'news', 'official', 'password', 'pay', 'payment', 'payments', 'plans', 'preview', 'press', 'pricing',
    'privacy', 'profile', 'public', 'register', 'report', 'reset', 'robots', 'search', 'security', 'settings', 'share',
    'shared', 'shop', 'sign-in', 'sign-up', 'signin', 'signup', 'site', 'sitemap', 'sites', 'src', 'static', 'status',
    'store', 'support', 'team', 'templates', 'terms', 'test', 'user', 'users', 'verify', 'website', 'websites', 'welcome',
    'www'
  ])
);

grant insert (short_name), update (short_name) on public.shares to authenticated;

/* The same as before, and now also by its short name. */
create or replace function public.shared_website(link text) returns jsonb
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
  where s.is_on and (s.key = link or s.short_name = lower(link))
$$;
