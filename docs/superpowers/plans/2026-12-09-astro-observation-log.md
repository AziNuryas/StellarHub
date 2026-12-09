# Astro Observation Log Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a private-first astronomy observation journal with safe optional sharing to StellarHUB's existing feed.

**Architecture:** Store structured records in a new Supabase `observation_logs` table, enforce ownership and visibility with RLS, and expose owner CRUD plus shared read. The UI provides list/create/detail/edit/delete; explicit sharing creates one ordinary post linked by `observation_log_id`, rendering only the approved shared fields. Private data and exact location remain inaccessible to public feed readers.

**Tech Stack:** Next.js App Router, React, TypeScript, Supabase Postgres/RLS/Storage, existing feed posts, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-09-astro-observation-log-design.md`

## Global Constraints

- Logs are private by default; users can explicitly publish/share an observation to the existing community feed.
- Enforce ownership and visibility rules in Supabase RLS, not only in the UI.
- Do not expose precise coordinates from private logs.
- For shared logs, ask the user to choose whether to share exact coordinates or only a location label/approximate location.
- First version treats gear and EXIF as optional user-entered/upload metadata; no automatic EXIF parser or dedicated gear inventory.
- Live telescope/device integrations, public astronomy catalog, push/email, and gamification are out of scope.
- Shared observations use normal posts and the existing `images` storage bucket; do not add a new notification type or weaken the existing notification RLS policy.
- Keep all changes scoped to this plan; do not stage/commit unrelated existing work in the dirty working tree.

## Review Focus

- A non-owner attempts to read a private log directly → RLS denies it (Task 1).
- A user attempts to write another user's `user_id`, invalid Bortle value, or unknown visibility → database rejects it (Task 1).
- A shared log contains precise coordinates or private notes → public rendering omits them unless explicitly opted in (Task 2/4).
- Sharing is retried or an observation is edited → there is never more than one linked feed post, and edits do not silently publish private fields (Task 3).
- A user deletes a log whose linked post was independently changed or removed → cleanup does not delete an unrelated post (Task 3).

---

### Task 1: Observation schema, RLS, and data contract

**Files:**
- Create: `supabase/migrations/20261210000000_create_observation_logs.sql`
- Create: `lib/observations/types.ts`
- Create: `lib/observations/privacy.mjs`
- Test: `lib/observations/privacy.test.mjs`
- Test: `.superpowers/sdd/2026-12-09-astro-observation-log/rls-check.sql` (local-only harness)

**Interfaces:**
- Produces `ObservationLog`, `ObservationVisibility = 'private' | 'shared'`, `sanitizeSharedObservation(log)`, and a database contract consumed by later tasks.
- Table fields: `id uuid`, `user_id uuid`, `object_name text`, `object_catalog_id text`, `object_type text`, `observed_at timestamptz`, `location_name text`, `latitude double precision`, `longitude double precision`, `share_exact_location boolean not null default false`, `bortle_scale smallint`, `seeing text`, `transparency text`, `notes text`, `equipment text`, `image_url text`, `exif jsonb`, `visibility text not null default 'private'`, `post_id uuid`, timestamps.

- [x] **Step 1: Write failing privacy sanitizer tests**
  - Test that a private log is not returned as a shared payload.
  - Test that shared output omits coordinates unless `share_exact_location=true` and strips private owner-only fields.
- [x] **Step 2: Run tests and confirm expected failure**
  - Run: `node --test lib/observations/privacy.test.mjs`
  - Expected: fail because `privacy.mjs` is not implemented.
- [x] **Step 3: Implement migration and sanitizer**
  - Add table constraints: `bortle_scale IS NULL OR BETWEEN 1 AND 9`; visibility exactly `private`/`shared`; latitude/longitude either both null or both present; `share_exact_location` only controls public serialization.
  - Enable RLS. Authenticated users may select/update/delete own rows; insert requires `user_id=auth.uid()` and private visibility by default. Shared rows may be selected by authenticated users and anon users. Add indexes for owner/date and shared/date.
  - Add grants required by PostgREST, plus a stable unique feed link field (`post_id` unique where not null).
  - Implement `sanitizeSharedObservation(log)` returning only id, owner id, object/date, location label, conditions, equipment, image URL, and notes intended for sharing; omit precise coordinates unless the explicit flag is true, and omit EXIF by default.
- [x] **Step 4: Add local RLS acceptance SQL**
  - Assert owner CRUD, private non-owner denial, shared non-owner read, own user_id enforcement, invalid Bortle/visibility rejection, and unauthenticated read only for shared rows.
- [x] **Step 5: Run sanitizer and local RLS tests**
  - Expected: all privacy cases pass; no private record leaks to a non-owner.
- [x] **Step 6: Run `npx tsc --noEmit` and `git diff --check`**
- [x] **Step 7: Commit Task 1**

### Task 2: Observation list and create/edit/detail UI

**Files:**
- Create: `app/observations/page.tsx`
- Create: `app/observations/new/page.tsx`
- Create: `app/observations/[id]/page.tsx`
- Create: `components/observations/ObservationForm.tsx`
- Create: `components/observations/ObservationCard.tsx`
- Modify: `components/shared/Navbar.tsx`
- Test: `lib/observations/form-validation.mjs` and `.test.mjs`

**Interfaces:**
- Consumes Task 1 types and Supabase table/RLS contract.
- Produces authenticated `/observations`, `/observations/new`, and `/observations/[id]` flows.

- [x] **Step 1: Write failing form validation tests**
  - Require trimmed `object_name` and valid `observed_at`; accept optional Bortle only in integer range 1–9; ensure privacy default is private.
- [x] **Step 2: Run tests and confirm expected failure**
  - Run: `node --test lib/observations/form-validation.test.mjs`
- [x] **Step 3: Implement pure form validation helper and verify tests pass**
- [x] **Step 4: Build responsive private-first list and form**
  - List owner logs newest first; search by object, filter private/shared; actions respect RLS and ownership.
  - Form groups object/time, location/conditions, notes, gear/media; exact-location sharing is an explicit checkbox, unchecked by default.
  - Allow optional image URL in initial scope; do not upload images unless existing Storage access/policies are confirmed in the repository.
- [x] **Step 5: Build detail/edit/delete and owner authorization states**
  - Missing or non-visible IDs show a not-found state without disclosing whether a private row exists.
- [x] **Step 6: Add navigation link and verify keyboard/mobile affordances**
- [x] **Step 7: Run focused tests, `npx tsc --noEmit`, `npm run build`, and `git diff --check`**
- [x] **Step 8: Commit Task 2**

### Task 3: Safe share-to-feed lifecycle

**Files:**
- Modify: `app/observations/[id]/page.tsx`
- Modify: `app/feed/page.tsx`
- Modify: posts schema with a nullable `observation_log_id` link in a forward-only migration (timestamp selected after Task 1 migration is committed)
- Create: `lib/observations/sharing.mjs` and `.test.mjs`

**Interfaces:**
- Consumes `sanitizeSharedObservation(log)` and observation CRUD from Tasks 1–2.
- Produces `shareObservation({supabase, observation, userId}) -> Promise<{postId:string}|{error:string}>`.

- [x] **Step 1: Write failing tests for share payload allowlist, duplicate retry, and unshare/private transition behavior**
- [x] **Step 2: Run tests and confirm failure**
- [x] **Step 3: Add migration link column, uniqueness, and RLS rules**
  - Only the owner can attach/detach their observation; public clients cannot forge a link on arbitrary posts.
- [x] **Step 4: Implement sharing with idempotent post creation**
  - Create an ordinary feed post containing a concise summary and link; use a guarded transaction/RPC or equivalent idempotent path so concurrent/retried share cannot create duplicate posts.
  - Include only user-approved shared fields; never serialize private notes/exact coordinates by default.
- [x] **Step 5: Render linked observation card in feed and observation detail**
- [x] **Step 6: Implement unshare and delete cleanup**
  - Unshare detaches/deletes only the linked post created for that log. A missing/already-deleted post is safe; unrelated posts are never removed.
- [x] **Step 7: Verify all share/privacy tests, local RLS SQL, TypeScript, build, and diff check**
- [x] **Step 8: Commit Task 3**

### Task 4: End-to-end verification and documentation

**Files:**
- Modify: `README.md` (feature overview only)
- Modify: plan checkboxes/status
- Verify: all files from Tasks 1–3

**Interfaces:**
- Consumes completed schema, routes, sharing behavior.
- Produces verified first-version feature; no production DB deployment unless separately authorized.

- [x] **Step 1: Run full unit suite `node --test lib/**/*.test.mjs`**
- [x] **Step 2: Run local Supabase migration reset and observation RLS tests only if local Supabase is available; never target remote**
- [x] **Step 3: Run `npx tsc --noEmit`, `npm run build`, and `git diff --check`**
- [x] **Step 4: Review private/shared flows and verify no exact-location/private-note exposure in feed source**
- [x] **Step 5: Update README and plan status; report production migration pending separately**
- [x] **Step 6: Commit only this feature's files; do not push/deploy**

---

## Status (2026-12-09)

Tasks 1–3 implemented and Task 4 verified locally. Nothing deployed.

### Added
- `supabase/migrations/20261210000000_create_observation_logs.sql` — table, constraints, RLS, sanitized `shared_observation_logs` view, guarded `share_observation`/`unshare_observation` RPCs.
- `supabase/migrations/20261210000100_link_posts_observations.sql` — adds `posts.observation_log_id` with unique + cascade FK + write guard. Guarded because this repo does not track the base `posts` schema; it applies on databases where `posts` exists (production) and skips locally with a notice.
- `lib/observations/` — `types.ts`, `privacy.mjs` + test, `form-validation.mjs` + test, `sharing.mjs` + test.
- `components/observations/` — `ObservationForm.tsx`, `ObservationCard.tsx`.
- `app/observations/` — list, new, detail, and edit routes.
- Navbar "Observasi" entry; feed posts with `observation_log_id` render a link to the observation detail.

### Verification
- `npm test`: 125 pass (26 new unit tests for privacy, form validation, and share/unshare helpers).
- `npm run typecheck` and `npm run build`: pass; build includes `/observations`, `/observations/new`, `/observations/[id]`, `/observations/[id]/edit`.
- Local RLS harness: 22/22 checks — private insert default, ownership enforcement, direct visibility/post_id writes denied, feed-link forging denied, read isolation, anon base-table denial, idempotent share, cross-user share denial, sanitized view (no `private_notes`/`exif`, coordinates null unless opted in), unshare deletes only the linked post, anon cannot execute the RPC.

Harness (scratch, not committed): `/home/einsteinn/.hermes/cache/scratch/test_observation_rls.sh`. It stubs the base `posts` schema locally and applies the guarded link migration, because the repo's migrations do not include the feed tables.

### Notes / gaps
- No EXIF parsing, no storage upload, no push/email (spec non-goals); images are external public URLs only.

### Production apply (2026-12-09)
- `npx supabase db push --remote --yes` applied both migrations to `hwdslmeohnmvwijyzazy` (production).
- `migration list --remote` now shows both `20261210000000` and `20261210000100` as applied remotely.
- Read-only REST check as anon: `GET /rest/v1/shared_observation_logs?select=id&limit=1` returned `200 []`, confirming PostgREST sees the view and the schema cache is refreshed (no shared rows yet).
- Browser still needs a hard reload (and an active session) to pick it up; the base table remains owner-only, so anon correctly has no base-table access.
