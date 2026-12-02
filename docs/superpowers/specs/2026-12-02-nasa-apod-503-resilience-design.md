# NASA APOD 503 Resilience — Design Spec

**Date:** 2026-12-02  
**Status:** Approved to execute (user requested direct execution on NASA fix)

## Problem
When `https://api.nasa.gov/planetary/apod` returns HTTP 503 (or is unreachable):
1. `app/api/nasa/apod/route.ts` returns HTTP 503 directly.
2. `app/nasa/page.tsx` (`loadInitialAPOD`) throws an `Error` and calls `console.error(e)`, triggering the Next.js Dev Console Error overlay.
3. Because `items` remains `[]`, the page renders `0 item · total 0 hari termuat` and *"Tidak ada data yang cocok dengan kriteria pencarian Anda."* — misleadingly looking like an empty search result with no retry action.

## Approaches Considered
1. **Error + Retry only:** Show a dedicated 503 error banner with a Retry button. *Tradeoff:* Page has no content at all during NASA outages.
2. **Stale cache / fallback only:** Serve cached/fallback items silently. *Tradeoff:* User doesn't know data is stale or have a way to retry live NASA data.
3. **Combined (Chosen):** Server-side in-memory stale cache + curated fallback APOD items when upstream returns 5xx/network error, paired with an explicit non-blocking warning banner and Retry button in `app/nasa/page.tsx` (and no `console.error` overlay).

## Design
1. **Server (`lib/nasa/apod-cache.mjs` + `app/api/nasa/apod/route.ts`):**
   - Cache successful APOD responses in memory keyed by normalized query params (`date`, `start_date`, `end_date`, `thumbs`, `count`).
   - On upstream 5xx / network error / invalid JSON:
     - If a cached response exists for that key, return `200` with the cached payload and header `X-NASA-APOD-Source: stale-cache`.
     - If no cache exists, return `503` with a structured JSON `{ msg, fallbackAvailable: true }` (or let client fall back cleanly) — actually, returning `503` with `{ msg }` when uncached allows the client to distinguish "live/stale-cache" vs "upstream down + curated fallback". Even better: keep `/api/nasa/apod` returning `200` with `X-NASA-APOD-Source: stale-cache` when cache hits, and `503` with `{ msg }` when uncached so tests and callers can observe real 503s when no cache exists, while `app/nasa/page.tsx` handles 503 gracefully with curated fallback items + Retry button + warning banner!
2. **Client (`app/nasa/page.tsx`):**
   - Replace `console.error(e)` in `loadInitialAPOD` / `loadAPODData` with `console.warn` so Next.js Dev Error Overlay does not pop up on expected upstream 503s.
   - Add `apiError` / `isUsingFallback` state and a `FALLBACK_APOD_ITEMS` list (real NASA APOD public image URLs already allowed in `next.config.ts`).
   - When `loadInitialAPOD` gets a non-ok response (like 503) or network error:
     - Set `apiError` message, set `isUsingFallback = true`, populate `items` with `FALLBACK_APOD_ITEMS`, and show a non-blocking toast/banner with a **"Coba Lagi"** (Retry) button.
   - When `items.length === 0` due to an error (not search), show the error + Retry UI instead of *"Tidak ada data yang cocok dengan kriteria pencarian Anda."*
