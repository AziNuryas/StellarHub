-- Feed/social tables that already exist in production but predate tracked
-- migrations: likes, comments, post_images, bookmarks, follows,
-- user_preferences, blocked_users, plus the sanitized shared observation view.
--
-- Derived from the verified production columns so a fresh database can be built
-- from `supabase/migrations` alone. Everything is guarded, so applying this to
-- production is a no-op apart from re-creating the indexes/policies/triggers
-- below with the same definitions.
--
-- Forward-only migration: do not edit after applying to production.

-- ── Tables ─────────────────────────────────────────────────────────────────

create table if not exists public.likes (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid,
  post_id uuid,
  created_at timestamptz default now(),
  constraint likes_pkey primary key (id),
  constraint likes_user_id_post_id_key unique (user_id, post_id),
  constraint likes_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint likes_post_id_fkey foreign key (post_id) references public.posts (id) on delete cascade
);

create table if not exists public.comments (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid,
  post_id uuid,
  content text not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  parent_id uuid,
  constraint comments_pkey primary key (id),
  constraint comments_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint comments_post_id_fkey foreign key (post_id) references public.posts (id) on delete cascade,
  constraint comments_parent_id_fkey foreign key (parent_id) references public.comments (id) on delete cascade
);

create table if not exists public.post_images (
  id uuid not null default extensions.uuid_generate_v4(),
  post_id uuid,
  url text not null,
  order_index integer not null default 0,
  created_at timestamptz default now(),
  constraint post_images_pkey primary key (id),
  constraint post_images_post_id_fkey foreign key (post_id) references public.posts (id) on delete cascade
);

-- Production bookmarks do not have title/image_url; keep only the columns that
-- actually exist there.
create table if not exists public.bookmarks (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid,
  post_id uuid,
  apod_id text,
  apod_date text,
  apod_explanation text,
  bookmark_type text default 'post',
  created_at timestamptz default now(),
  constraint bookmarks_pkey primary key (id),
  constraint bookmarks_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint bookmarks_post_id_fkey foreign key (post_id) references public.posts (id) on delete set null
);

-- Constraint names are load-bearing: the app joins with
-- `profiles!follows_follower_id_fkey` and `profiles!follows_following_id_fkey`.
create table if not exists public.follows (
  id uuid not null default extensions.uuid_generate_v4(),
  follower_id uuid not null,
  following_id uuid not null,
  created_at timestamptz default now(),
  constraint follows_pkey primary key (id),
  constraint follows_follower_id_following_id_key unique (follower_id, following_id),
  constraint follows_follower_id_fkey foreign key (follower_id) references public.profiles (id) on delete cascade,
  constraint follows_following_id_fkey foreign key (following_id) references public.profiles (id) on delete cascade,
  constraint follows_not_self check (follower_id <> following_id)
);

create table if not exists public.user_preferences (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid not null,
  email_notifications boolean default true,
  push_notifications boolean default true,
  notif_likes boolean default true,
  notif_comments boolean default true,
  notif_follows boolean default true,
  notif_nasa_updates boolean default true,
  theme text default 'dark',
  language text default 'id',
  font_size text default 'medium',
  private_account boolean default false,
  hide_stats boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint user_preferences_pkey primary key (id),
  constraint user_preferences_user_id_key unique (user_id),
  constraint user_preferences_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade
);

create table if not exists public.blocked_users (
  id uuid not null default extensions.uuid_generate_v4(),
  user_id uuid not null,
  blocked_user_id uuid not null,
  created_at timestamptz default now(),
  constraint blocked_users_pkey primary key (id),
  constraint blocked_users_user_id_blocked_user_id_key unique (user_id, blocked_user_id),
  constraint blocked_users_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint blocked_users_blocked_user_id_fkey foreign key (blocked_user_id) references public.profiles (id) on delete cascade
);

-- Reconcile tables that already exist without every column. Fresh tables above
-- already have them.
alter table public.likes
  add column if not exists user_id uuid,
  add column if not exists post_id uuid,
  add column if not exists created_at timestamptz default now();

alter table public.comments
  add column if not exists user_id uuid,
  add column if not exists post_id uuid,
  add column if not exists content text not null,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now(),
  add column if not exists parent_id uuid;

alter table public.post_images
  add column if not exists post_id uuid,
  add column if not exists url text not null,
  add column if not exists order_index integer not null default 0,
  add column if not exists created_at timestamptz default now();

alter table public.bookmarks
  add column if not exists user_id uuid,
  add column if not exists post_id uuid,
  add column if not exists apod_id text,
  add column if not exists apod_date text,
  add column if not exists apod_explanation text,
  add column if not exists bookmark_type text default 'post',
  add column if not exists created_at timestamptz default now();

alter table public.follows
  add column if not exists follower_id uuid not null,
  add column if not exists following_id uuid not null,
  add column if not exists created_at timestamptz default now();

alter table public.user_preferences
  add column if not exists user_id uuid not null,
  add column if not exists email_notifications boolean default true,
  add column if not exists push_notifications boolean default true,
  add column if not exists notif_likes boolean default true,
  add column if not exists notif_comments boolean default true,
  add column if not exists notif_follows boolean default true,
  add column if not exists notif_nasa_updates boolean default true,
  add column if not exists theme text default 'dark',
  add column if not exists language text default 'id',
  add column if not exists font_size text default 'medium',
  add column if not exists private_account boolean default false,
  add column if not exists hide_stats boolean default false,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

alter table public.blocked_users
  add column if not exists user_id uuid not null,
  add column if not exists blocked_user_id uuid not null,
  add column if not exists created_at timestamptz default now();

-- ── Indexes ────────────────────────────────────────────────────────────────

create index if not exists idx_likes_post_id on public.likes (post_id);
create index if not exists idx_comments_post_id on public.comments (post_id);
create index if not exists idx_post_images_post_id_order_index
  on public.post_images (post_id, order_index);
create index if not exists idx_bookmarks_user_id on public.bookmarks (user_id);
create index if not exists idx_follows_following_id on public.follows (following_id);

-- ── Shared observation view ────────────────────────────────────────────────
-- Sanitized public view over shared observation logs. Never exposes
-- private_notes or post_id; coordinates are null unless the owner explicitly
-- opted into exact location (matching lib/observations/types.ts).
--
-- Keep security_invoker = false (definer): observation_logs RLS is owner-only,
-- so an invoker view would return no rows to anon/non-owner readers. This view
-- is the privacy boundary and exposes only safe columns.

drop view if exists public.shared_observation_logs;

create view public.shared_observation_logs
with (security_invoker = false)
as
select
  l.id,
  l.user_id,
  l.object_name,
  l.object_catalog_id,
  l.object_type,
  l.observed_at,
  l.location_name,
  case when l.share_exact_location then l.latitude else null end as latitude,
  case when l.share_exact_location then l.longitude else null end as longitude,
  l.bortle_scale,
  l.seeing,
  l.transparency,
  l.shared_notes,
  l.equipment,
  l.image_url,
  l.created_at,
  l.updated_at
from public.observation_logs l
where l.visibility = 'shared';

-- ── Triggers ───────────────────────────────────────────────────────────────

drop trigger if exists update_comments_updated_at on public.comments;
create trigger update_comments_updated_at
  before update on public.comments
  for each row execute function public.update_updated_at_column();

drop trigger if exists update_user_preferences_updated_at on public.user_preferences;
create trigger update_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.update_updated_at_column();

-- ── Row level security ─────────────────────────────────────────────────────

alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.post_images enable row level security;
alter table public.bookmarks enable row level security;
alter table public.follows enable row level security;
alter table public.user_preferences enable row level security;
alter table public.blocked_users enable row level security;

-- likes: everyone can read, only the owner can like/unlike.
drop policy if exists "likes_select_all" on public.likes;
create policy "likes_select_all"
  on public.likes for select using (true);

drop policy if exists "likes_insert_own" on public.likes;
create policy "likes_insert_own"
  on public.likes for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "likes_delete_own" on public.likes;
create policy "likes_delete_own"
  on public.likes for delete to authenticated using (auth.uid() = user_id);

-- comments: everyone can read, only the owner can write.
drop policy if exists "comments_select_all" on public.comments;
create policy "comments_select_all"
  on public.comments for select using (true);

drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own"
  on public.comments for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "comments_update_own" on public.comments;
create policy "comments_update_own"
  on public.comments for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "comments_delete_own" on public.comments;
create policy "comments_delete_own"
  on public.comments for delete to authenticated using (auth.uid() = user_id);

-- post_images: everyone can read, only the post owner can attach/change images.
drop policy if exists "post_images_select_all" on public.post_images;
create policy "post_images_select_all"
  on public.post_images for select using (true);

drop policy if exists "post_images_insert_post_owner" on public.post_images;
create policy "post_images_insert_post_owner"
  on public.post_images for insert to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_images.post_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "post_images_update_post_owner" on public.post_images;
create policy "post_images_update_post_owner"
  on public.post_images for update to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_images.post_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_images.post_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "post_images_delete_post_owner" on public.post_images;
create policy "post_images_delete_post_owner"
  on public.post_images for delete to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_images.post_id and p.user_id = auth.uid()
    )
  );

-- bookmarks: only the owner can read or change their saved items.
drop policy if exists "bookmarks_select_own" on public.bookmarks;
create policy "bookmarks_select_own"
  on public.bookmarks for select to authenticated using (auth.uid() = user_id);

drop policy if exists "bookmarks_insert_own" on public.bookmarks;
create policy "bookmarks_insert_own"
  on public.bookmarks for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "bookmarks_update_own" on public.bookmarks;
create policy "bookmarks_update_own"
  on public.bookmarks for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "bookmarks_delete_own" on public.bookmarks;
create policy "bookmarks_delete_own"
  on public.bookmarks for delete to authenticated using (auth.uid() = user_id);

-- follows: everyone can read, only the follower can create/remove a follow.
drop policy if exists "follows_select_all" on public.follows;
create policy "follows_select_all"
  on public.follows for select using (true);

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own"
  on public.follows for insert to authenticated with check (auth.uid() = follower_id);

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own"
  on public.follows for delete to authenticated using (auth.uid() = follower_id);

-- user_preferences: only the owner can read or change their preferences.
drop policy if exists "user_preferences_select_own" on public.user_preferences;
create policy "user_preferences_select_own"
  on public.user_preferences for select to authenticated using (auth.uid() = user_id);

drop policy if exists "user_preferences_insert_own" on public.user_preferences;
create policy "user_preferences_insert_own"
  on public.user_preferences for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "user_preferences_update_own" on public.user_preferences;
create policy "user_preferences_update_own"
  on public.user_preferences for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_preferences_delete_own" on public.user_preferences;
create policy "user_preferences_delete_own"
  on public.user_preferences for delete to authenticated using (auth.uid() = user_id);

-- blocked_users: only the owner can read or change their block list.
drop policy if exists "blocked_users_select_own" on public.blocked_users;
create policy "blocked_users_select_own"
  on public.blocked_users for select to authenticated using (auth.uid() = user_id);

drop policy if exists "blocked_users_insert_own" on public.blocked_users;
create policy "blocked_users_insert_own"
  on public.blocked_users for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "blocked_users_update_own" on public.blocked_users;
create policy "blocked_users_update_own"
  on public.blocked_users for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "blocked_users_delete_own" on public.blocked_users;
create policy "blocked_users_delete_own"
  on public.blocked_users for delete to authenticated using (auth.uid() = user_id);

-- ── Grants ─────────────────────────────────────────────────────────────────

grant all on table public.likes to anon, authenticated, service_role;
grant all on table public.comments to anon, authenticated, service_role;
grant all on table public.post_images to anon, authenticated, service_role;
grant all on table public.bookmarks to anon, authenticated, service_role;
grant all on table public.follows to anon, authenticated, service_role;
grant all on table public.user_preferences to anon, authenticated, service_role;
grant all on table public.blocked_users to anon, authenticated, service_role;

revoke all on public.shared_observation_logs from public, anon, authenticated;
grant select on public.shared_observation_logs to anon, authenticated;
