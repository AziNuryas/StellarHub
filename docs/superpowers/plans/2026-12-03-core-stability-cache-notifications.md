# Core Stability, Route Caching & Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix random auto-logouts, eliminate slow loading when switching between `/explore` and `/nasa`, and make notifications work end-to-end.

**Architecture:** Harden `AuthContext.tsx` session checks, mount `@tanstack/react-query` in `app/layout.tsx` and cache `/explore` & `/nasa` queries, and add a `lib/notifications.ts` helper + interactive `Navbar.tsx` notification bell + triggers on like/comment/follow.

**Tech Stack:** Next.js 16 App Router, React 19, `@tanstack/react-query`, `@supabase/supabase-js`, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-03-core-stability-cache-notifications-design.md`

---

### Task 1: Fix Auto-Logout in `app/contexts/AuthContext.tsx`
**Files:**
- Modify: `app/contexts/AuthContext.tsx`

- [x] **Step 1:** Update `checkAuth()` so transient `getSession()` errors or `AbortError` do NOT call `clearAllAuthStorage()` or wipe `sb-*` tokens.
- [x] **Step 2:** Update `onAuthStateChange` to handle `SIGNED_IN`, `TOKEN_REFRESHED`, `USER_UPDATED`, and `SIGNED_OUT` cleanly.
- [x] **Step 3:** Verify `npx tsc --noEmit`.

---

### Task 2: React Query Provider & Caching for `/explore` and `/nasa`
**Files:**
- Create: `components/providers/QueryProvider.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/explore/page.tsx`
- Modify: `app/nasa/page.tsx`

- [x] **Step 1:** Create `components/providers/QueryProvider.tsx` with `staleTime: 5 * 60 * 1000`, `gcTime: 30 * 60 * 1000`, `refetchOnWindowFocus: false`.
- [x] **Step 2:** Wrap `{children}` (inside `app/layout.tsx`) with `<QueryProvider>`.
- [x] **Step 3:** Update `app/explore/page.tsx` to cache initial & search results in React Query (`useQueryClient` / `useQuery`) so returning to `/explore` renders cached articles immediately without a loading spinner.
- [x] **Step 4:** Update `app/nasa/page.tsx` to read/write initial APOD items via React Query cache (`queryKey: ['nasa-apod-initial']`) so returning to `/nasa` renders cached items immediately.
- [x] **Step 5:** Verify `npx tsc --noEmit`.

---

### Task 3: End-to-End Notifications
**Files:**
- Create: `lib/notifications.ts`
- Modify: `components/shared/Navbar.tsx`
- Modify: `app/feed/page.tsx`
- Modify: `app/post/[id]/page.tsx`
- Modify: `app/profile/page.tsx`
- Modify: `app/profile/[username]/page.tsx`

- [x] **Step 1:** Create `lib/notifications.ts` exporting `createNotification(...)` (skips when `actorId === userId`, swallows errors gracefully so social actions never fail if notifications table RLS/schema differs).
- [x] **Step 2:** Upgrade `components/shared/Navbar.tsx` Bell button with unread badge, dropdown showing latest notifications, mark-as-read / mark-all-read, Realtime subscription, and link to `/notifications`.
- [x] **Step 3:** Call `createNotification` on like, comment, and follow in `app/feed/page.tsx`, `app/post/[id]/page.tsx`, `app/profile/page.tsx`, and `app/profile/[username]/page.tsx`.
- [x] **Step 4:** Verify `npx tsc --noEmit`.


---

## Status (updated 2026-12-07)

**All checkboxes above are checked.** Tasks 1–3 were already satisfied/completed in the working tree; Task 3 Step 3 was finished by this session, then re-verified.

**Commits (local `main`, NOT pushed):**
- `0e37687` Core stability, caching & end-to-end notifications + groundwork
- `94aba28` Tonight's Sky / Sky Events + Supabase CLI scaffolding *(extra; was not in original plan; user-requested)*
- `001e0be` Migrate browser auth to @supabase/ssr cookies + refresh session in middleware *(extra hardening; addresses secondary auto-logout cause)*

**Verified:** `npx tsc --noEmit`, `npm run build`, `node --test lib/nasa/*.test.mjs` (7/7), per-task + scoped subagent reviews (findings fixed + re-reviewed); pages serve 200.

**Remaining / blocked (not part of checked items):**
- [ ] **Supabase CLI `link` + `db push`** — requires `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`. `supabase` CLI v3.5.0 installed; `supabase init` done. Migrations ready in `supabase/migrations/`:
  - `20261203000000_notifications.sql`
  - `20261203000100_sky_event_reminders.sql`
- [ ] Verify live DB: `notifications` table + RLS (`insert as actor`, `insert system reminder`, read/update/delete own) + `supabase_realtime` + `replica identity full`; `notifications` inserts are best-effort until applied. Also verify which DB triggers (if any) already insert notifications (would duplicate).
- [ ] **Tonight's Sky Fase 2:** scheduled reminders delivery — `pg_cron` block in migration OR Supabase Edge Function (service role); app-side `fireDueSkyEventReminders` already checks on open. `SUPABASE_SERVICE_ROLE_KEY` needed for service-role scheduler.
- [ ] Backlog (not started): Astro-Observation Log + Gear/EXIF + objek (#M42/Bortle), mention `@`, hashtag klik, quote/repost, Bookmark/Koleksi Kosmik, Space Mission Tracker / ISS live + countdown, Gamifikasi badge/achievement.

**SDD ledger:** `.superpowers/sdd/2026-12-03-core-stability-cache-notifications/progress.md` + task briefs/reports/reviews.
