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

- [ ] **Step 1:** Update `checkAuth()` so transient `getSession()` errors or `AbortError` do NOT call `clearAllAuthStorage()` or wipe `sb-*` tokens.
- [ ] **Step 2:** Update `onAuthStateChange` to handle `SIGNED_IN`, `TOKEN_REFRESHED`, `USER_UPDATED`, and `SIGNED_OUT` cleanly.
- [ ] **Step 3:** Verify `npx tsc --noEmit`.

---

### Task 2: React Query Provider & Caching for `/explore` and `/nasa`
**Files:**
- Create: `components/providers/QueryProvider.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/explore/page.tsx`
- Modify: `app/nasa/page.tsx`

- [ ] **Step 1:** Create `components/providers/QueryProvider.tsx` with `staleTime: 5 * 60 * 1000`, `gcTime: 30 * 60 * 1000`, `refetchOnWindowFocus: false`.
- [ ] **Step 2:** Wrap `{children}` (inside `app/layout.tsx`) with `<QueryProvider>`.
- [ ] **Step 3:** Update `app/explore/page.tsx` to cache initial & search results in React Query (`useQueryClient` / `useQuery`) so returning to `/explore` renders cached articles immediately without a loading spinner.
- [ ] **Step 4:** Update `app/nasa/page.tsx` to read/write initial APOD items via React Query cache (`queryKey: ['nasa-apod-initial']`) so returning to `/nasa` renders cached items immediately.
- [ ] **Step 5:** Verify `npx tsc --noEmit`.

---

### Task 3: End-to-End Notifications
**Files:**
- Create: `lib/notifications.ts`
- Modify: `components/shared/Navbar.tsx`
- Modify: `app/feed/page.tsx`
- Modify: `app/post/[id]/page.tsx`
- Modify: `app/profile/page.tsx`
- Modify: `app/profile/[username]/page.tsx`

- [ ] **Step 1:** Create `lib/notifications.ts` exporting `createNotification(...)` (skips when `actorId === userId`, swallows errors gracefully so social actions never fail if notifications table RLS/schema differs).
- [ ] **Step 2:** Upgrade `components/shared/Navbar.tsx` Bell button with unread badge, dropdown showing latest notifications, mark-as-read / mark-all-read, Realtime subscription, and link to `/notifications`.
- [ ] **Step 3:** Call `createNotification` on like, comment, and follow in `app/feed/page.tsx`, `app/post/[id]/page.tsx`, `app/profile/page.tsx`, and `app/profile/[username]/page.tsx`.
- [ ] **Step 4:** Verify `npx tsc --noEmit`.
