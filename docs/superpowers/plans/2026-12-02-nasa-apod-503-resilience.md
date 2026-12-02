# NASA APOD 503 Resilience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/nasa` and `/api/nasa/apod` resilient to NASA API HTTP 503 outages using server-side stale caching, curated fallback items, a clear Retry banner, and no Next.js dev error overlay.

**Architecture:** Extract a small testable stale-cache helper in `lib/nasa/apod-cache.mjs` used by `app/api/nasa/apod/route.ts`, and update `app/nasa/page.tsx` to handle 503/upstream failures gracefully with fallback data, a Retry button, and `console.warn` instead of `console.error`.

**Tech Stack:** Next.js 16 App Router, TypeScript, Node built-in test runner (`node --test`), Lucide icons, Sonner toasts.

**Spec:** `docs/superpowers/specs/2026-12-02-nasa-apod-503-resilience-design.md`

## Global Constraints
- Preserve existing `readJsonResponse` behavior and all 4 existing tests in `lib/nasa/read-json-response.test.mjs`.
- Do not expose `NASA_API_KEY` to the client; keep all NASA upstream calls server-side via `/api/nasa/apod`.
- Must pass `npx tsc --noEmit`, `node --test`, and `npm run build`.

---

### Task 1: Server-side APOD Stale Cache & Route Integration

**Files:**
- Create: `lib/nasa/apod-cache.mjs`
- Create: `lib/nasa/apod-cache.d.mts`
- Create: `lib/nasa/apod-cache.test.mjs`
- Modify: `app/api/nasa/apod/route.ts`

**Interfaces:**
- Produces: `createApodCache()` in `lib/nasa/apod-cache.mjs` with `{ get(key), set(key, data), buildKey(searchParams) }`.
- Consumed by: `app/api/nasa/apod/route.ts` (`GET`).

- [ ] **Step 1: Write failing tests in `lib/nasa/apod-cache.test.mjs`**
  Test `buildKey` normalization, `set`/`get` hit, and `get` miss.
- [ ] **Step 2: Run `node --test lib/nasa/apod-cache.test.mjs` to verify failure**
- [ ] **Step 3: Implement `lib/nasa/apod-cache.mjs` and `lib/nasa/apod-cache.d.mts`**
- [ ] **Step 4: Update `app/api/nasa/apod/route.ts` to cache 200 JSON responses and serve stale cache with `X-NASA-APOD-Source: stale-cache` on upstream 5xx / network failure / invalid JSON**
- [ ] **Step 5: Run `node --test lib/nasa/apod-cache.test.mjs lib/nasa/read-json-response.test.mjs` and verify PASS**

---

### Task 2: Client-side 503 Error, Fallback & Retry UX in `/nasa`

**Files:**
- Modify: `app/nasa/page.tsx`

**Interfaces:**
- Consumes: `/api/nasa/apod` (`X-NASA-APOD-Source` header optional, `{ msg }` on error).

- [ ] **Step 1: Replace `console.error` in `loadAPODData` and `loadInitialAPOD` with `console.warn` so expected 503s do not trigger Next.js dev error overlay**
- [ ] **Step 2: Add `apiError`, `isUsingFallback`, and `FALLBACK_APOD_ITEMS` in `app/nasa/page.tsx`**
- [ ] **Step 3: When `loadInitialAPOD` fails (e.g. HTTP 503), populate `items` with `FALLBACK_APOD_ITEMS`, set `isUsingFallback = true` and `apiError`, and show a non-blocking banner with a "Coba Lagi" button calling `loadInitialAPOD()`**
- [ ] **Step 4: Also handle `X-NASA-APOD-Source: stale-cache` header by showing a subtle info banner with "Refresh dari NASA"**
- [ ] **Step 5: Verify `npx tsc --noEmit` and `npm run build` pass**
