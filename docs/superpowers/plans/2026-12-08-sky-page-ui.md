# Sky Page UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the visual hierarchy and readability of the Sky page without changing its existing behavior.

**Architecture:** Restyle the Sky page and Tonight's Sky panel using existing Tailwind utilities and lucide icons. Keep event generation, GPS, authentication, and reminder APIs untouched; correct the inaccurate location helper copy.

**Tech Stack:** Next.js, React, Tailwind CSS, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-08-sky-page-ui-design.md`

## Global Constraints
- No changes to astronomy calculations, data sources, Supabase, reminders, routes, or dependencies.
- UI-only changes in `app/sky/page.tsx` and `components/sky/TonightsSky.tsx` if needed.
- Maintain responsive mobile/desktop behavior and accessible button names/focus states.
- Preserve all existing computations, geolocation, auth, and reminder interactions.

## Review Focus
- Narrow mobile viewport: content stacks without horizontal overflow; reminder control remains reachable.
- Wide viewport: content uses available space without excessively long line lengths.
- Logged-out state: event calendar remains visible while reminder actions remain hidden as before.
- Logged-in state: reminder toggle remains wired and its accessible title/state remains meaningful.
- GPS selection/loading: location button remains available and displays current action/state.

---

### Task 1: Refresh Sky page hierarchy and event calendar

**Files:**
- Modify: `app/sky/page.tsx`
- Modify: `components/sky/TonightsSky.tsx` only if needed for visual consistency

**Interfaces:**
- Consumes: existing `SkyEvent`, `ObserverLocation`, `TonightsSky`, reminder and Supabase client interfaces.
- Produces: same page behavior and event list, with improved responsive presentation.

- [ ] **Step 1: Record baseline verification**
  - Run `npx tsc --noEmit` and `npm run build` before changes.
  - Expected: both exit successfully (record any pre-existing warnings).
- [ ] **Step 2: Implement editorial visual hierarchy**
  - Add clear hero/introduction hierarchy and subtle decorative styling without new dependencies.
  - Refine Tonight's Sky card spacing/contrast and event rows into an easy-to-scan date/type hierarchy.
  - Preserve reminder buttons and GPS action handlers, accessible names, loading/current-location feedback, and responsive wrapping.
  - Correct text implying location can be changed in event cards; the GPS control is inside Tonight's Sky.
- [ ] **Step 3: Verify checks**
  - Run `npx tsc --noEmit`, `npm run build`, and `git diff --check`.
  - Inspect the diff to confirm no business logic, APIs, calculations, auth, or reminder behavior changed.
- [ ] **Step 4: Report changed files and verification; do not commit/deploy**
