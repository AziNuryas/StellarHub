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

Migration `20261208000000_harden_notification_insert_policy.sql` is committed and applied to the local DB via `supabase db reset`.

Local verification passed (10/10, local Supabase only, never remote):
- Allowed inserts as `authenticated` with matching actor: `like`, `comment`, `follow` to another user.
- Denied by RLS: `sky_event`, unknown type, self-notification, wrong actor, null actor, and system insert to self.
- `public.fire_sky_event_reminders()` executes as its owner and delivers one due reminder (returns 1).
- Authenticated cannot execute the scheduler function (`permission denied`).
- Read isolation: user A sees 0 rows for user B.

Harness (scratch, not committed): `/home/einsteinn/.hermes/cache/scratch/test_notification_rls.sh`. It resets the local DB and runs all cases above.

Pending: apply the migration and the scheduler migration to production, confirm the pg_cron job is active, then re-run the same checks against a production branch. Requires separate explicit confirmation; nothing was deployed.
