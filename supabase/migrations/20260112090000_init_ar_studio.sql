-- ═══════════════════════════════════════════════════════════════════════════
-- AR STUDIO — schema, row level security, private storage, rate limiting
-- Run with: supabase db push   (or paste into the SQL editor)
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── Experiences ────────────────────────────────────────────────────────────
-- The browser generates a UUID before compiling, so the storage folder and the
-- row share the same id: <user_id>/<experience_id>/...
create table if not exists public.experiences (
  id            uuid primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  title         text not null default 'Untitled experience',
  image_path    text not null,
  video_path    text not null,
  target_path   text not null,
  aspect_ratio  text not null,
  video_fit     text not null default 'cover',
  crop_settings jsonb not null default '{}'::jsonb,
  status        text not null default 'draft',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  published_at  timestamptz,

  constraint experiences_aspect_ratio_check
    check (aspect_ratio in ('1:1', '4:3', '9:16', '16:9')),
  constraint experiences_video_fit_check
    check (video_fit in ('cover', 'contain')),
  constraint experiences_status_check
    check (status in ('draft', 'processing', 'published', 'failed', 'archived')),
  constraint experiences_title_check
    check (char_length(title) between 1 and 80),
  constraint experiences_image_path_check
    check (image_path like user_id::text || '/' || id::text || '/original-image.%'),
  constraint experiences_video_path_check
    check (video_path like user_id::text || '/' || id::text || '/video.%'),
  constraint experiences_target_path_check
    check (target_path = user_id::text || '/' || id::text || '/target.mind'),
  constraint experiences_crop_settings_check
    check (jsonb_typeof(crop_settings) = 'object')
);

comment on table public.experiences is
  'AR STUDIO experiences. Only owners can read/write; public visitors read published rows through the get-experience edge function.';
comment on column public.experiences.crop_settings is
  'Frozen crop + video fit metadata reproduced by the public AR renderer.';

create index if not exists experiences_user_created_idx
  on public.experiences (user_id, created_at desc);

create index if not exists experiences_status_created_idx
  on public.experiences (status, created_at desc);

-- Keep updated_at honest.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists experiences_set_updated_at on public.experiences;
create trigger experiences_set_updated_at
  before update on public.experiences
  for each row execute function public.set_updated_at();

-- ── Write guard ────────────────────────────────────────────────────────────
-- Owners may add drafts and rename them, but only the service role (the
-- publish-experience edge function) may mark an experience published or change
-- its storage paths. This stops a client from "publishing" a row whose files
-- were never verified.
create or replace function public.guard_experience_writes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_service boolean := coalesce(auth.jwt() ->> 'role', '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if not is_service then
      if new.status not in ('draft', 'processing') then
        raise exception 'New experiences must start as draft or processing.'
          using errcode = 'check_violation';
      end if;
      if new.published_at is not null then
        raise exception 'published_at is managed by the AR STUDIO service.'
          using errcode = 'check_violation';
      end if;
    end if;
    return new;
  end if;

  -- UPDATE
  if new.id <> old.id or new.user_id <> old.user_id then
    raise exception 'Ownership fields are immutable.'
      using errcode = 'check_violation';
  end if;

  if not is_service then
    if new.image_path <> old.image_path
       or new.video_path <> old.video_path
       or new.target_path <> old.target_path then
      raise exception 'Asset paths are immutable.'
        using errcode = 'check_violation';
    end if;

    if new.status <> old.status then
      raise exception 'Experience status is managed by the AR STUDIO service.'
        using errcode = 'check_violation';
    end if;

    if new.published_at is distinct from old.published_at then
      raise exception 'published_at is managed by the AR STUDIO service.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists experiences_guard_writes on public.experiences;
create trigger experiences_guard_writes
  before insert or update on public.experiences
  for each row execute function public.guard_experience_writes();

-- ── Row level security ─────────────────────────────────────────────────────
alter table public.experiences enable row level security;

revoke all on public.experiences from anon;
grant select, insert, update, delete on public.experiences to authenticated;

drop policy if exists experiences_select_own on public.experiences;
create policy experiences_select_own
  on public.experiences for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists experiences_insert_own on public.experiences;
create policy experiences_insert_own
  on public.experiences for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists experiences_update_own on public.experiences;
create policy experiences_update_own
  on public.experiences for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Direct deletes are allowed only for unpublished rows (draft cleanup).
-- Published experiences must go through delete-experience so storage is
-- cleaned up too.
drop policy if exists experiences_delete_own_unpublished on public.experiences;
create policy experiences_delete_own_unpublished
  on public.experiences for delete
  to authenticated
  using (auth.uid() = user_id and status <> 'published');

-- ── Private storage buckets ────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('ar-images',  'ar-images',  false, 15728640,  array['image/jpeg', 'image/png', 'image/webp']),
  ('ar-videos',  'ar-videos',  false, 125829120, array['video/mp4', 'video/webm']),
  ('ar-targets', 'ar-targets', false, 83886080,  array['application/octet-stream', 'application/x-mind', 'binary/octet-stream'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Owners may read, upload and remove objects inside their own prefix:
-- <auth.uid()>/<experience_id>/...
-- There is deliberately no UPDATE policy: objects are never replaced in place.
do $$
declare
  bucket_name text;
begin
  foreach bucket_name in array array['ar-images', 'ar-videos', 'ar-targets']
  loop
    execute format('drop policy if exists %I on storage.objects',
      bucket_name || '_select_own');
    execute format(
      'create policy %I on storage.objects for select to authenticated
       using (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text)',
      bucket_name || '_select_own', bucket_name);

    execute format('drop policy if exists %I on storage.objects',
      bucket_name || '_insert_own');
    execute format(
      'create policy %I on storage.objects for insert to authenticated
       with check (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text)',
      bucket_name || '_insert_own', bucket_name);

    execute format('drop policy if exists %I on storage.objects',
      bucket_name || '_delete_own');
    execute format(
      'create policy %I on storage.objects for delete to authenticated
       using (bucket_id = %L and (storage.foldername(name))[1] = auth.uid()::text)',
      bucket_name || '_delete_own', bucket_name);
  end loop;
end;
$$;

-- ── Rate limiting ──────────────────────────────────────────────────────────
-- Service-role only. Used by the public read function (per IP) and the publish /
-- delete functions (per user).
create table if not exists public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  created_at   timestamptz not null default now(),
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_hits integer;
begin
  if p_key is null or length(p_key) = 0
     or p_limit is null or p_limit <= 0
     or p_window_seconds is null or p_window_seconds <= 0 then
    return false;
  end if;

  v_window_start := pg_catalog.to_timestamp(
    pg_catalog.floor(
      EXTRACT(epoch from pg_catalog.clock_timestamp()) / p_window_seconds
    ) * p_window_seconds
  );

  insert into public.rate_limits as rl (key, window_start, hits)
  values (left(p_key, 200), v_window_start, 1)
  on conflict (key, window_start)
  do update set hits = rl.hits + 1
  returning rl.hits into v_hits;

  -- Opportunistic, cheap garbage collection.
  if pg_catalog.random() < 0.02 then
    delete from public.rate_limits
    where window_start < pg_catalog.clock_timestamp() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer)
  to service_role;

-- ── Verification query (optional, run manually) ────────────────────────────
-- select tablename, rowsecurity from pg_tables
--  where schemaname = 'public' and tablename = 'experiences';
