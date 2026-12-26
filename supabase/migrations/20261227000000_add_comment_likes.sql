-- Track comment likes: the table already exists in production (used by the
-- comment Like button), so this migration is guarded and a no-op there.
-- Forward-only migration: do not edit after applying to production.

create table if not exists public.comment_likes (
  id uuid not null default extensions.uuid_generate_v4(),
  comment_id uuid not null,
  user_id uuid not null,
  created_at timestamptz default now(),
  constraint comment_likes_pkey primary key (id),
  constraint comment_likes_comment_id_fkey foreign key (comment_id) references public.comments (id) on delete cascade,
  constraint comment_likes_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint comment_likes_unique unique (comment_id, user_id)
);

alter table public.comment_likes
  add column if not exists comment_id uuid,
  add column if not exists user_id uuid,
  add column if not exists created_at timestamptz default now();

create index if not exists idx_comment_likes_comment_id on public.comment_likes (comment_id);
create index if not exists idx_comment_likes_user_id on public.comment_likes (user_id);

alter table public.comment_likes enable row level security;

drop policy if exists "comment_likes_select_all" on public.comment_likes;
create policy "comment_likes_select_all"
  on public.comment_likes for select using (true);

drop policy if exists "comment_likes_insert_own" on public.comment_likes;
create policy "comment_likes_insert_own"
  on public.comment_likes for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "comment_likes_delete_own" on public.comment_likes;
create policy "comment_likes_delete_own"
  on public.comment_likes for delete to authenticated
  using (auth.uid() = user_id);

grant all on table public.comment_likes to anon, authenticated, service_role;
