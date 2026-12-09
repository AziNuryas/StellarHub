# Astro Observation Log — Design

**Date:** 2026-12-09  
**Status:** Approved (revised after production schema check)

## Intent

Give StellarHUB astronomers a useful place to record what they observed, remember observing conditions and equipment, and optionally share discoveries with the community. Make private recording safe and easy while keeping sharing one deliberate choice.

## Goals

- Authenticated users can create, view, edit, and delete their own observation logs.
- Logs are private by default; users can explicitly publish/share an observation to the existing community feed.
- Record observed object, observation date/time, location, sky conditions (including Bortle scale), notes, equipment, and optional image/EXIF metadata.
- Provide a clean mobile-friendly list/detail/create experience consistent with StellarHUB.
- Enforce ownership and visibility rules in Supabase RLS **and** enforce column-level privacy in the database, not only in the UI.
- Shared observations should link back to their observation detail and display attribution in the feed.

## Non-goals

- Live telescope/device integrations or automatic EXIF extraction in the first version.
- Publicly searchable astronomy catalog, maps, or object ephemeris computation.
- Replacing existing feed posts or changing their current permissions.
- Push/email notifications or gamification in this feature.
- Uploading private images to Supabase Storage in the first version. The existing `images` bucket is public, so v1 accepts an optional external image URL only.

## Approaches considered

1. **Chosen: private-first records + sanitized shared view + explicit feed post.** Store structured data in an owner-only table. Shared rows are exposed only through a database view that contains safe columns. Sharing creates one ordinary feed post linked to the log.
2. **Base table readable for shared rows.** Simpler, but RLS is row-level, not column-level. Other users could query `private_notes`, `exif`, or exact coordinates directly through PostgREST. Rejected.
3. **Feed posts with observation fields embedded in post content.** Smaller schema change, but logs become difficult to search/manage and privacy is tied to feed post behavior. Rejected.
4. **Always-public observation log.** Strong community discovery but makes private notes impossible. Rejected.

## Product flow (proposed)

```text
Observation Log
  ├─ New observation → fill details → Save privately (default)
  │                                  └→ optional “Share to feed”
  ├─ My logs → filter/search → detail → edit/delete
  └─ Shared feed post → observation detail (public fields only)
```

## Data model

### `observation_logs` (owner-only base table)

Required: `object_name`, `observed_at`.

Optional: `object_catalog_id` (e.g. M42), `object_type`, `location_name`, `latitude`, `longitude`, `share_exact_location` (default false), `bortle_scale` (1–9), `seeing`, `transparency`, `private_notes`, `shared_notes`, `equipment`, `image_url`, `exif` (owner-only), `visibility` (`private`/`shared`, default private), timestamps.

Privacy rules:

- `private_notes` and `exif` are never exposed to shared/public readers.
- `shared_notes` is the only notes field exposed to shared readers.
- Exact coordinates are exposed only when `share_exact_location = true`; otherwise shared readers receive null coordinates.
- v1 `image_url` must be a public URL. Private image upload is out of scope.

### `shared_observation_logs` (sanitized view)

A database view over shared rows exposing only:

`id`, `user_id`, `object_name`, `object_catalog_id`, `object_type`, `observed_at`, `location_name`, `latitude`, `longitude`, `bortle_scale`, `seeing`, `transparency`, `shared_notes`, `equipment`, `image_url`, timestamps.

`latitude`/`longitude` are null unless `share_exact_location = true`. The view does not expose `private_notes` or `exif`.

### Feed link

`posts.observation_log_id` is the single source of truth for a shared log's feed post:

- Nullable, unique, FK to `observation_logs(id)` with `on delete cascade`.
- A trigger prevents clients from setting/changing the link directly; only the share RPC can set it.
- Deleting a log cascades only its linked post. Deleting an unrelated post is impossible.

## Security and data rules

- Base table RLS: owner-only SELECT/INSERT/UPDATE/DELETE for `authenticated`; no `anon` access.
- Insert requires `user_id = auth.uid()` and `visibility = 'private'`. Sharing changes visibility through the share RPC.
- Shared reads go through `shared_observation_logs`, never the base table.
- `share_observation(log_id)` and `unshare_observation(log_id)` are `SECURITY DEFINER` RPCs, owner-only, idempotent, and set `search_path` safely.
- Account deletion cascades through `auth.users` to `observation_logs`, and from there to the linked feed post.
- The sanitizer helper in `lib/observations/privacy.mjs` is defense in depth for feed/detail rendering; the database view is the primary privacy boundary.

## UI direction

- Add an “Observasi” entry reachable from primary navigation/profile.
- List view: private/shared status, object, date, location label, small thumbnail, search and simple filters.
- Create/edit: grouped, mobile-friendly form; privacy defaults to private; separate “Catatan pribadi” and “Catatan untuk dibagikan” fields; exact-location sharing is an explicit checkbox, unchecked by default.
- Detail: observation summary, conditions, gear, shared notes, image, ownership actions, and share-to-feed action.
- Warn that image URLs are public and that exact coordinates become visible when the sharing checkbox is enabled.

## Open implementation details (resolved)

- Feed schema confirmed: `posts` has `title`, `content`, `image_url`, `category`; add `observation_log_id`.
- Storage confirmed: `images` bucket is public and upload policies only cover `avatars`/`posts`; v1 uses external image URLs and does not upload private images.
- Shared reads use a view, not the base table.
- RLS tests cover private denial, shared view column safety, coordinate opt-in, ownership spoofing, and feed-link forging.
