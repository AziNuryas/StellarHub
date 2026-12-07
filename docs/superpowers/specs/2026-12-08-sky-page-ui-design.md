# Sky Page UI Refresh — Design

**Date:** 2026-12-08
**Status:** Approved, with wide-screen layout revision on 2026-12-08

## Intent
Make the existing Sky page feel polished and easier to scan while retaining all working astronomy, location, authentication, and reminder behavior.

## Approaches
- **Editorial astronomy dashboard (selected):** stronger hero hierarchy, restrained celestial accents, well-spaced Tonight's Sky data cards, and a readable event timeline. Keeps the existing content and behavior while improving composition.
- **Compact data dashboard:** denser rows and more visible events at once, but would retain the crowded/utility feel the user dislikes.

## Goals
- Improve hierarchy and responsive spacing on the Sky page.
- Make Tonight's Sky, location control, and upcoming events visually coherent.
- Keep Indonesian explanatory text accurate; remove the claim that location is configurable in the event cards.
- Preserve all existing computations, geolocation, auth, and reminder interactions.

## Non-goals / constraints
- No changes to astronomy calculations, data sources, Supabase, reminders, routes, or dependencies.
- UI-only changes in `app/sky/page.tsx` and `components/sky/TonightsSky.tsx` if needed.
- Maintain responsive mobile/desktop behavior and accessible button names/focus states.

## Design
Use an editorial dashboard layout with a clear page intro, a Tonight's Sky panel, four concise metric cards, and a chronological event list with date/type hierarchy and reminder control. Align the page to the app's content width (1100px, matching Feed/NASA) with a small uppercase eyebrow and a gradient Archivo Black title matching Explore. Cards use the app's theme tokens (`--bg-surface`, `--border`, `--bg-elevated`, `--text-*`, `--accent`) so dark and light themes stay consistent. Event rows show a compact date block on larger screens and stack cleanly on mobile. Keep visual decoration lightweight. Correct location copy so GPS control is clearly located in Tonight's Sky.

The user reviewed the browser screenshot and approved this correction: remove the half-width feel and large empty right side, and make the page visually consistent with the rest of the app. A root-cause fix was required in `app/globals.css`: its universal margin/padding reset was unlayered and therefore overrode Tailwind utilities (including `mx-auto` and spacing) app-wide. The redundant reset was removed because Tailwind Preflight already provides it inside `@layer base`.

## Acceptance checks
- Page still renders Tonight's Sky and the upcoming event list.
- GPS location button, reminder buttons, and existing state/action behavior remain wired as before.
- Layout remains legible at narrow and wide viewport sizes.
- No new dependency or behavior/schema change.
