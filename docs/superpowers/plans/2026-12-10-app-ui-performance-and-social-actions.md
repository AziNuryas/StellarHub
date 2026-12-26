# App UI Performance and Social Actions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make authenticated StellarHUB UI surfaces feel lighter by removing heavy content shadows/blur, while refining feed comment threads and like feedback without touching landing or profile pages.

**Architecture:** Make route-scoped styling changes in the existing inline CSS, CSS modules, and page styles; do not introduce a shared global override. Keep shared navbar styles unchanged, flatten repeated content surfaces on in-scope pages, and update post likes/comment visuals using existing lucide-react and CSS patterns.

**Tech Stack:** Next.js 16, React 19, TypeScript, lucide-react, existing CSS-in-template-string and inline styling.

**Spec:** `docs/superpowers/specs/2026-12-10-app-ui-performance-design.md`

## Global Constraints

- “Do not change the landing page (`app/page.tsx`) or landing navigation styles.”
- “Do not change either profile page (`app/profile/page.tsx`, `app/profile/[username]/page.tsx`) or styles/components used exclusively by those pages.”
- “Do not add actual nested replies, reply persistence, or a new comment data model; comments are currently flat and the connector is visual only.”
- “Do not change authentication, business logic, feed query behavior, or add dependencies.”
- Keep navbar styling unchanged because landing and authenticated navbar CSS is shared; remove blur only from in-scope authenticated content surfaces.
- “Retain clear layering and readability for dialogs, dropdowns, image viewers, and other overlays using solid or lightly translucent surfaces instead of blur.”
- Use the existing `npm run typecheck` and `npm test` scripts; no dependencies or schema changes.

## Review Focus

- Reduced-motion preference: new like feedback must stop animating under `prefers-reduced-motion: reduce` (verify feed styles).
- Light theme contrast: flatter feed, Explore, Community and Settings surfaces remain distinguishable and readable (verify those tasks in both themes).
- Last comment row: connector ends cleanly and does not imply another reply (verify feed visual/manual check).
- Dark/light modal readability: opaque replacement backdrops and surfaces preserve legible contrast and clear overlay separation (verify feed, Explore, and NASA viewer tasks).
- Busy/empty loading states and unrelated action buttons: styling-only edits must not change behavior (run typecheck/tests and smoke-check affected screens).

---

## File Structure

- `app/feed/page.tsx` — repeated feed/composer/sidebar card effects, carousel/lightbox/menu overlays, comment connector, like icon and animation.
- `app/explore/page.tsx`, `app/explore/components/ExploreCard.tsx`, `app/explore/components/ExploreDetailModal.tsx` — Explore content-card/overlay blur and oversized shadows.
- `app/nasa/page.tsx`, `components/nasa/Lightbox.tsx` — NASA page and image lightbox effects.
- `app/community/page.tsx` — member cards and search field shadows/hover lift.
- `app/settings/page.tsx` — repeated settings card/header/sidebar blur and decorative button shadows.
- `app/notifications/page.tsx` — decorative glow on notification timeline dot.
- `app/post/[id]/page.tsx` — standalone post surface blur and like icon/feedback.
- `/sky` and `/observations` pages/components — audit found no matching `box-shadow`, `backdrop-filter`, or blur styling; do not modify unless a concrete heavy effect is found during implementation.

## Task 1: Flatten feed surfaces and refine comment/like UI

**Files:**
- Modify: `app/feed/page.tsx`

**Interfaces:**
- Keep current `PostCard`, `onLike`, `onComment`, and post/comment data interfaces unchanged.
- Use `ThumbsUp` from existing `lucide-react` exports; no dependency changes.

- [ ] Record a baseline/manual reproduction on `/feed`: heavy card hover, composer/sidebar blur, comment rows, and like interaction.
- [x] Remove `backdrop-filter` from `.pcard`, `.compose`, and `.scard`; remove the large hover shadow and lift from `.pcard`. Use solid theme-compatible `--card` surfaces, thin borders, and border-color hover feedback.
- [x] Reduce decorative shadows on the new-post and scroll-top controls; do not remove focus indicators or alter click behavior.
- [x] Replace the post action `Heart` with `ThumbsUp`; preserve `liked` state and labels, use a short subtle activation animation, and disable that animation under `prefers-reduced-motion: reduce`.
- [x] Add a thin visual connector between consecutive `.cmt-row` avatar positions, with a clean end at the last visible row; keep comment data flat and current Reply button behavior unchanged.
- [x] Remove blur from feed-specific carousel overlays and action menu; replace with sufficiently opaque backgrounds. Keep the image lightbox readable using a dark backdrop and flat image surface rather than backdrop blur or oversized image shadow.
- [ ] Manually verify feed in dark/light themes, initial/hover/liked states, first/last comments, open/closed comment panel, reduced motion, and narrow viewport. Verify clicking like/comment/share/bookmark still follows existing behavior.

## Task 2: Reduce Explore and NASA image overlay effects

**Files:**
- Modify: `app/explore/page.tsx`
- Modify: `app/explore/components/ExploreCard.tsx`
- Modify: `app/explore/components/ExploreDetailModal.tsx`
- Modify: `app/nasa/page.tsx` (only concrete visual effects found in the NASA page)
- Modify: `components/nasa/Lightbox.tsx`

**Interfaces:**
- Keep existing event-card, modal, and lightbox props/state unchanged.
- Preserve dialog semantics, focus/keyboard handling, and action behavior.

- [x] Flatten Explore cards: replace hover lift/large shadow with border-color feedback; remove blur from source and stats badges, using more opaque badge backgrounds.
- [x] Remove blur and oversized decorative shadow from Explore detail/image overlays; retain a restrained static modal separation cue and readable dark backdrop. Remove any directly associated Explore image overlay blur/shadow declarations in `app/explore/page.tsx`.
- [x] Remove concrete NASA page card/overlay `backdropFilter` and oversized `boxShadow` styling in `app/nasa/page.tsx` without altering content or interactions.
- [x] Remove NASA lightbox backdrop/arrow blur and reduce the modal shadow; use solid/darkened surfaces with clear contrast.
- [ ] Manually verify Explore card hover, modal open/close, and NASA lightbox navigation at desktop/mobile sizes and in both supported themes.

## Task 3: Flatten Community, Settings, and Notifications decoration

**Files:**
- Modify: `app/community/page.tsx`
- Modify: `app/settings/page.tsx`
- Modify: `app/notifications/page.tsx`

**Interfaces:**
- No changes to settings state, community search/filtering, notification state, or route behavior.

- [x] Replace Community search shadow and member-card shadows/lift with border-color or background feedback; remove imperative hover shadow/transform assignments but preserve hover affordances.
- [x] Remove blur from Settings header/sidebar/content cards; retain opaque theme-aware card backgrounds. Reduce only decorative save-button hover shadow, not focus styles.
- [x] Remove the decorative glow shadow from the Notifications timeline dot while preserving its color and placement.
- [ ] Manually verify Community loading/empty/populated states, Settings sidebar/content in dark/light themes, and Notifications unread/read appearance.

## Task 4: Align standalone post detail like UI

**Files:**
- Modify: `app/post/[id]/page.tsx`

**Interfaces:**
- Keep `handleLike`, optimistic state updates, `applyLike`, and persistence unchanged.
- Use the same `ThumbsUp` presentation and short reduced-motion-aware feedback as the feed.

- [x] Replace the standalone post card's `backdrop-blur-xl` with an opaque post surface; preserve border/rounding and readability.
- [x] Replace the post-like `Heart` with `ThumbsUp`; add minimal activation feedback with a reduced-motion override.
- [x] Verify liked/unliked and failed-like rollback behavior remains intact; run typecheck.

## Task 5: Final regression and scope verification

**Files:**
- Review all files modified by Tasks 1–4; do not edit excluded routes.

- [x] Run `npm run typecheck` and confirm it exits successfully.
- [x] Run `npm test` and confirm all tests pass.
- [x] Search changed in-scope files for remaining `backdrop-filter`, `backdropFilter`, blur utilities, large decorative shadows, and profile/landing paths. Confirm shared navbar styles are unchanged; remaining small shadows are static separation/focus cues.
- [x] Review `git diff --name-only` and confirm it contains no `app/page.tsx`, `components/shared/Navbar.tsx`, profile page, or profile-only component changes.
- [ ] Summarize manual checks that were performed; report any unavailable browser/device checks without claiming them as verified.

> **Manual verification note (2026-12-26):** Automated checks passed on `main` after merging `ui-performance` — `tsc --noEmit` clean and `node --test lib/` = 130/130 pass; grep confirms no remaining `backdrop-filter`/`backdropFilter`/`backdrop-blur` in in-scope files; `git diff --name-only 67c5cca..HEAD` contains no `app/page.tsx`, `components/shared/Navbar.tsx`, or profile paths. Browser/device smoke-checks (dark/light themes, hover/liked states, reduced motion, narrow viewport, modal/lightbox navigation) were **not** performed in this environment and remain unverified. The baseline-reproduction item in Task 1 also remains unchecked for the same reason.
