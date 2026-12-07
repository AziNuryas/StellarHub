# Scheduled Sky Event Reminders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Deliver due Sky Event reminders automatically into StellarHUB notifications using Supabase Postgres `pg_cron`, even when users are offline.

**Architecture:** Add one forward-only SQL migration with a `SECURITY DEFINER` transactional worker and a named five-minute cron job. Claim due rows atomically with `FOR UPDATE SKIP LOCKED`, insert notifications, then mark those reminders sent in the same transaction. Keep the app-side fallback.

**Tech Stack:** Supabase CLI, PostgreSQL, `pg_cron`, SQL migrations.

**Spec:** `docs/superpowers/specs/2026-12-07-scheduled-sky-reminders-design.md`

## Global Constraints
- Do not modify already-applied migrations; add a new timestamped migration.
- Do not reset/repair production migration history again.
- Scheduler interval: every 5 minutes.
- Notification type: `sky_event`; system `actor_id` is `NULL`; `is_read=false`.
- Claim only due reminders where `sent_at IS NULL AND remind_at <= now()`.
- Insert notification and set `sent_at` atomically; do not mark failed reminders sent.
- Use a fixed safe `search_path` for the security-definer function.
- Keep app-side polling as fallback; do not add Edge Function/service-role secrets.
- Production push only after dry-run confirms only the new migration will apply.

## Review Focus
- Concurrent workers must not emit duplicate notifications → SQL transaction + `FOR UPDATE SKIP LOCKED`; test two invocations against a local/temporary database if available.
- Failure during notification insert must not mark reminder sent → transaction rollback; include SQL validation/transaction test.
- Empty/no-due run is a no-op → test function with no due rows.
- Cron scheduling must be idempotent (no duplicate named jobs) → migration test / query `cron.job` after apply.
- RLS bypass must be constrained to the intended worker → fixed `search_path`, schema-qualified objects, revoke public execute; test ordinary authenticated role cannot call worker.

---

### Task 1: Add safe scheduler migration

**Files:**
- Create: `supabase/migrations/20261207000000_schedule_sky_event_reminders.sql`
- Modify: `docs/superpowers/specs/2026-12-07-scheduled-sky-reminders-design.md` only if implementation reveals a decision-changing constraint.

**Interfaces:**
- Consumes: existing tables `public.sky_event_reminders(id,user_id,event_key,title,note,remind_at,sent_at)` and `public.notifications(user_id,actor_id,type,message,is_read)`.
- Produces: `public.fire_sky_event_reminders() RETURNS integer`; cron job `stellarhub-sky-event-reminders` scheduled every five minutes.

- [ ] **Step 1: Verify extension availability and production state**
  - Run `npx supabase migration list --remote` and `npx supabase db push --remote --dry-run`.
  - Inspect `pg_extension` / `cron.job` using Supabase SQL Editor if CLI cannot query SQL directly.
  - Expected: prior migrations are aligned; only the new migration is pending; `pg_cron` is available or can be enabled. If not, STOP and report.
- [ ] **Step 2: Add migration with transactional, atomic worker**
  - Enable `pg_cron` idempotently.
  - Create/recreate `public.fire_sky_event_reminders() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public`.
  - Claim due reminders with `FOR UPDATE SKIP LOCKED`; insert one row per reminder into `public.notifications` (`actor_id=NULL`, `type='sky_event'`, `is_read=false`) and set `sent_at` only for claimed reminders within the same transaction.
  - Return count inserted; no-due is zero.
  - Revoke execute from `PUBLIC`, `anon`, `authenticated`; grant execute to `postgres` (cron executes as migration/database owner). Use schema-qualified table/function references.
  - Make cron setup idempotent: unschedule existing job with exact name `stellarhub-sky-event-reminders` if present, then schedule `'*/5 * * * *'` with `select public.fire_sky_event_reminders();`.
- [ ] **Step 3: Review generated SQL for idempotency, lock scope, `search_path`, and rollback semantics**
  - Ensure a failed insert rolls back `sent_at` updates and the same reminder can retry.
  - Ensure concurrent calls cannot select the same reminder.
- [ ] **Step 4: Run remote dry-run**
  - Run: `npx supabase db push --remote --dry-run`
  - Expected: only `20261207000000_schedule_sky_event_reminders.sql` listed; no unexpected migrations.
- [ ] **Step 5: Apply to production with explicit approval**
  - Run `npx supabase db push --remote` only after human confirmation for this deployment.
  - Expected: migration applies successfully.
- [ ] **Step 6: Verify live behavior**
  - In SQL Editor, verify `cron.job` has exactly one matching job and correct schedule; verify worker function exists and grants are constrained.
  - Create a temporary due reminder for a test user; wait for cron, verify exactly one `notifications` row and non-null `sent_at`; wait another interval and verify no duplicate. Remove temporary test rows afterward.
  - Verify `npx supabase migration list --remote` shows local/remote migration aligned.
- [ ] **Step 7: Verify project checks and commit**
  - Run: `npx tsc --noEmit && npm run build`
  - Commit only the new migration and plan status/docs. Do not push to GitHub unless separately asked.
