# Core Stability, Route Caching & Notifications — Design Spec

**Date:** 2026-12-03  
**Status:** Approved to execute

## 1. Fix Auto-Logout (`app/contexts/AuthContext.tsx`)
- **Root Cause:** `checkAuth()` calls `clearAllAuthStorage()` whenever `supabase.auth.getSession()` returns an error or empty session during transient network hiccups, tab wakes, or token refresh races, wiping all `sb-*` refresh tokens from `localStorage`.
- **Fix:**
  - Never call `clearAllAuthStorage()` on transient `getSession()` errors or `AbortError`.
  - Only clear auth storage on explicit `SIGNED_OUT` auth state event (or explicit `logout()`), or when `getSession()` succeeds cleanly (`!error && !session`) AND no valid refresh is in progress.
  - Handle `USER_UPDATED` in `onAuthStateChange` so profile/session updates stay in sync.

## 2. Instant Route Switching (`Explore ↔ NASA ↔ Feed`)
- **Root Cause:** `@tanstack/react-query` is installed in `package.json` but not mounted, so `app/explore/page.tsx` and `app/nasa/page.tsx` discard state on unmount and re-fetch from scratch on every navigation.
- **Fix:**
  - Add `components/providers/QueryProvider.tsx` (`QueryClient` with `staleTime: 5 * 60 * 1000`, `gcTime: 30 * 60 * 1000`, `refetchOnWindowFocus: false`) and mount it in `app/layout.tsx`.
  - Use `useQuery` (or `queryClient.fetchQuery` / `useQuery` with `initialData` / `placeholderData`) in `app/explore/page.tsx` and `app/nasa/page.tsx` so switching between `/explore`, `/nasa`, and `/feed` renders cached items immediately without showing full-page loading spinners.

## 3. End-to-End Notifications
- **Root Cause:** `components/shared/Navbar.tsx` (rendered by `ClientLayout.tsx`) has a dead `<Bell />` button with no click handler, unread badge, or dropdown, and nothing in the app inserts rows into the `notifications` table on like, comment, or follow.
- **Fix:**
  - Create `lib/notifications.ts` with `createNotification({ supabase, userId, actorId, type, postId?, commentId?, message })` (non-blocking best-effort insert, skips self-notifications `userId === actorId`).
  - Wire `createNotification` into like, comment, and follow handlers in `app/feed/page.tsx`, `app/post/[id]/page.tsx`, `app/profile/page.tsx`, and `app/profile/[username]/page.tsx`.
  - Upgrade `components/shared/Navbar.tsx` `<Bell />` button to fetch unread notifications for the logged-in user, subscribe to Supabase Realtime `INSERT`/`UPDATE`/`DELETE` on `notifications`, display an unread count badge, and open a dropdown with recent notifications + "Tandai semua dibaca" + link to `/notifications`.
