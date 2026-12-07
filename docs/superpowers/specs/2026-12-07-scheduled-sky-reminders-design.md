# Scheduled Sky Event Reminders — Design

**Date:** 2026-12-07
**Status:** Approved to plan (user chose `pg_cron`)

## Intent
Deliver each user's opted-in Sky Event reminder automatically even when the user is not opening StellarHUB. Reuse `sky_event_reminders` and `notifications`, and run the scheduler in Supabase Postgres using `pg_cron`.

## Goals
- `pg_cron` runs every five minutes and turns due reminders into one `notifications` row per reminder.
- A reminder is claimed/sent once, safely under overlapping job executions.
- Successful delivery sets `sent_at`; failed transaction leaves reminder eligible for retry.
- Keep the current app-side reminder check as a fallback during rollout.

## Non-goals
- Push/email/SMS delivery; notifications remain in-app.
- New UI or schema changes beyond what correctness requires.
- Supabase Edge Function or external scheduler.
- Changing reminder lead time (currently 24 hours) or event generation.

## Existing state / constraints
- Production project is linked; `sky_event_reminders` and `notifications` migrations have already been applied.
- `supabase/migrations/20261203000100_sky_event_reminders.sql` currently contains commented pg_cron SQL only.
- Existing `fireDueSkyEventReminders` in `lib/sky/reminders.ts` is app-side and not suitable as cron worker (user-scoped RLS and concurrent duplicate risk).
- `notifications` has `actor_id null` for system notifications; system insertion can bypass RLS via a `SECURITY DEFINER` function owned by a privileged role.
- Migration history in production had to be repaired: two unknown historical versions `20261007000001`, `20261007000002` marked reverted. Do not reset migration history again.

## Approaches considered
1. **Chosen: Postgres `pg_cron` + transactional SQL function.** One DB function claims due reminders, inserts notifications and marks sent in a single transaction; cron calls it every 5 minutes. Lowest operational complexity and no app server needed. Requires `pg_cron` extension availability and correct function privileges.
2. Edge Function on schedule with service-role key. Flexible, but adds deployed function/secrets and another scheduler surface; unnecessary for a single DB-to-DB operation.
3. App-side polling only. Cannot deliver while app is closed and race-prone; does not meet the goal.

## Design details
- Add a new forward-only migration; do not edit applied migrations.
- Enable `pg_cron` (if not already enabled) and create `public.fire_sky_event_reminders()` as `SECURITY DEFINER`, with fixed safe `search_path`.
- Use a single transaction and row claiming (`FOR UPDATE SKIP LOCKED`) so concurrent invocations cannot duplicate.
- Select rows with `sent_at IS NULL AND remind_at <= now()`; insert `notifications(user_id, actor_id=NULL, type='sky_event', message, is_read=false)`; set `sent_at=now()` only for the rows inserted.
- Schedule named job `stellarhub-sky-event-reminders` every five minutes; replace/reschedule idempotently to avoid duplicate cron jobs.
- Keep app-side poll for now; after live verification it can remain as fallback (function must prevent duplicates via `sent_at`).
- Deployment: dry-run migration, review target production, then explicit user-authorized `supabase db push --remote`.

## Open implementation details
- Confirm `pg_cron` is available/enabled in this Supabase project; if the extension is unavailable, stop and report rather than silently switch architecture.
- Define cron job name and ensure repeatable migration behavior.
- Verify exactly-once behavior and SQL syntax before production apply; inspect migration list and test schema after.
