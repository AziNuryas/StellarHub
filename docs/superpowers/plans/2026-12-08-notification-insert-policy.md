# Notification Insert Policy Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent authenticated clients from inserting arbitrary or system notifications while preserving the app's social notification inserts.

**Architecture:** Add one forward-only Supabase SQL migration that replaces the two broad notification insert policies with one constrained actor policy. Verify policy allow/deny behavior in local Supabase using authenticated JWT contexts; do not apply the migration to production without separate explicit confirmation.

**Tech Stack:** Supabase CLI, PostgreSQL, SQL migrations.

**Spec:** `docs/superpowers/specs/2026-12-08-notification-insert-policy-design.md`

## Global Constraints
- Never modify already-applied migrations.
- Allowed authenticated insert types: exactly `like`, `comment`, `follow`.
- Authenticated inserts require `auth.uid() = actor_id` and `auth.uid() <> user_id`.
- Authenticated users cannot insert null-actor/system/self notifications.
- Do not alter notification select/update/delete policies.
- Do not touch production without separate explicit confirmation.

## Review Focus
- Existing social client inserts must continue to pass RLS: test each of `like`, `comment`, `follow`.
- A forged arbitrary type or `sky_event` must be rejected for another recipient.
- A self-notification must be rejected even for an allowed type.
- Null actor/system reminder insert must be rejected for authenticated role.
- Trusted scheduler/service-role insert path must remain available; verify the installed function privileges and exercise its trusted role locally if configured.

---

### Task 1: Constrain authenticated notification inserts

**Files:**
- Create: `supabase/migrations/20261208000000_harden_notification_insert_policy.sql`
- Verify: local Supabase database only

**Interfaces:**
- Consumes: `public.notifications` and existing `auth.uid()` policy context.
- Produces: one RLS insert policy named `insert social notifications as actor`.

- [x] **Step 1: Ensure local Supabase is running and migration baseline is clean**
  - Run `npx supabase status` (use the Docker access method available to the developer).
  - Run `npx supabase db reset` only against local Supabase; this recreates local DB from checked-in migrations. Never use a remote flag.
  - Expected: local migrations apply cleanly, including existing scheduler migration.
- [x] **Step 2: Add the forward-only migration**
  - Drop policies `insert as actor` and `insert system reminder` if present.
  - Create policy `insert social notifications as actor` for `INSERT TO authenticated` with `WITH CHECK (auth.uid() = actor_id AND auth.uid() <> user_id AND type IN ('like', 'comment', 'follow'))`.
- [x] **Step 3: Verify the migration applies locally**
  - Run `npx supabase migration up --local` or reset local DB as in Step 1.
  - Expected: migration succeeds; exactly the replacement authenticated insert policy exists.
- [x] **Step 4: Exercise RLS allow/deny cases locally**
  - Set local JWT claims/role to `authenticated`; test allowed inserts for `like`, `comment`, `follow` to a different user.
  - Assert inserts of `sky_event`, unknown type, same-user recipient, and null-actor system notification fail with RLS violation.
  - Verify trusted scheduler function can create a system notification as its privileged owner and authenticated cannot execute that function.
- [x] **Step 5: Run project checks and inspect diff**
  - Run `npx tsc --noEmit`.
  - Inspect `git diff --check` and confirm only the new migration and this plan/spec are added/changed.
- [x] **Step 6: Stop before production deployment**
  - Report local results and the exact pending migration.
  - Do not run any remote push; ask for separate explicit production confirmation if deployment is desired.

---

## Status (2026-12-09)

Migration added: `supabase/migrations/20261208000000_harden_notification_insert_policy.sql`. Its header calls out the deployment prerequisite: apply and verify `20261207000000_schedule_sky_event_reminders.sql` and the pg_cron job first.

Local verification: the RLS allow/deny suite ran RED against the old policies (authenticated `sky_event` insert was allowed) and GREEN after the migration on a local Supabase Postgres 17 image with real `auth.uid()`/roles. Results: `like`/`comment`/`follow` inserts pass; `sky_event`, unknown type, self-notification, and null-actor system insert are rejected; recipient can read own notifications but cannot read another user's; trusted owner insert succeeds; authenticated cannot execute `fire_sky_event_reminders()`.

**Not deployed to production.** Deploy order matters: `20261207000000_schedule_sky_event_reminders.sql` must be live first, because `lib/sky/reminders.ts` client-side `sky_event` inserts are rejected by this migration by design.

`npx tsc --noEmit` and `git diff --check` pass.

## Review follow-ups

- The app-side `fireDueSkyEventReminders` path remains in place but is rejected by the new policy by design; remove or gate this legacy client delivery attempt after pg_cron is confirmed live.
- A divergent database with a differently named permissive INSERT policy could retain that policy; inspect the live policy set during deployment verification.
- The executable RLS checks live in the git-ignored SDD workspace and are not part of the application migration commit.
