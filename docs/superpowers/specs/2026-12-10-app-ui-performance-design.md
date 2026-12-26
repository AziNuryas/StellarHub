# App UI Performance and Social Actions Design

## Intent

Make StellarHUB's authenticated application surfaces feel lighter and smoother by removing heavy decorative shadows and backdrop blur from content UI, especially repeated feed cards. Preserve existing shared navbar appearance, including its blur, to keep the landing page unchanged. Improve feed comment-thread readability with a connecting line between comment avatars, replace the like icon with a thumbs-up, and use a restrained, responsive animation.

## Goals

- Reduce repeated rendering effects (large shadows, backdrop filters, and unnecessary hover transforms) across authenticated application pages.
- Make the feed card, composer, and sidebar visually clean without heavy shadows or content-card blur.
- Preserve existing navbar styling; the application and landing navbar share CSS, so do not change either navbar's appearance.
- Show a thin visual connector between consecutive comments in the feed, suggesting a thread without adding nested-reply behavior.
- Use a thumbs-up for liking posts and a short, subtle press/pop response; honor `prefers-reduced-motion`.
- Preserve clear layering and readability for dialogs, dropdowns, image viewers, and other overlays using solid or lightly translucent surfaces instead of blur.
- Keep interactions, data fetching, likes, comments, and navigation behavior unchanged.

## Non-goals and boundaries

- Do not change the landing page (`app/page.tsx`) or landing navigation styles.
- Do not change either profile page (`app/profile/page.tsx`, `app/profile/[username]/page.tsx`) or styles/components used exclusively by those pages.
- Do not add actual nested replies, reply persistence, or a new comment data model; comments are currently flat and the connector is visual only.
- Do not change authentication, business logic, feed query behavior, or add dependencies.
- Do not remove all depth cues indiscriminately: overlays and menus may retain small, static shadows where needed for contrast and hierarchy. Remove backdrop blur from content surfaces; keep all existing shared navbar styles unchanged.

## Approaches considered

1. **Per-surface audit and focused styling changes (selected).** Inspect authenticated UI surfaces and tone down repeated/heavy effects where they occur; keep functional depth cues and navbar blur. This addresses the performance concern without broad unintended styling regressions.
2. **Global CSS override.** Faster, but risks changing profile, landing, dialogs, and components whose depth cues serve an important purpose. Rejected because the scope excludes profile/landing and the UI has route-specific styles.
3. **Feed-only cleanup.** Lowest risk and directly targets the stated pain point, but leaves other authenticated pages with the same expensive decorative effects. Rejected after the user selected a broader application-wide audit, explicitly excluding profiles.

## Scope

Audit authenticated application UI, including `/feed`, `/explore` and its cards/detail modal, `/nasa` and image viewer, `/sky`, `/observations` (list/detail/edit/new), `/community`, `/notifications`, `/settings`, and `/post/[id]`. Preserve the shared application/landing navbar styles unchanged. Apply only changes to decorative styling and the requested feed social-action presentation. The two profile routes and landing/auth/legal pages are excluded.

Feed-specific visual direction:

```text
[post card: flat surface, thin border, no heavy shadow/blur]
👍 Like  ·  Comment  ·  Repost  ·  Share

 avatar ┃ comment text
        ┃ next comment text
        ┃ next comment text
```

## Design details

- Replace repeated content-card `backdrop-filter` effects with readable, mostly opaque theme-aware backgrounds.
- Remove large feed-card hover shadow and lift; favor a border-color change or similarly cheap feedback. Review staggered entrance effects and avoid animating a large number of feed cards in a way that competes with scrolling.
- Apply the same principle to repeated cards and controls on in-scope app pages: remove decorative blur and oversized/glowing shadows; retain only restrained static shadows for overlays or controls where separation requires them.
- Preserve existing navbar appearance and remove content-surface blur from in-scope authenticated pages. The landing and authenticated app navbar share existing styles, so navbar changes are out of scope.
- For modal/lightbox surfaces, use opaque/darkened backdrops and clear surface contrast instead of backdrop blur.
- In feed comments, add a thin vertical connector at the avatar/row edge to visually link adjacent comment rows. Maintain a clean termination at the last row and ensure it adapts to light/dark themes; do not imply functional nesting.
- Replace the feed and post-detail post-like heart with `ThumbsUp` for consistency. Animate the icon briefly on activation with a small scale/opacity response (no repeated glow or long animation); disabled/reduced-motion users get no motion. Keep current optimistic like behavior and accessibility labels/state semantics intact.
- Keep the existing comment bubble and icon behavior except for visual refinement; do not create a nested reply flow.

## Constraints

- Reuse existing React, lucide-react, CSS-in-template-string and route styles; no dependency or data-model changes.
- Avoid broad selectors that affect excluded pages.
- Retain keyboard/focus accessibility and clear contrast for dark and light themes where supported.

## Open implementation choices

- Builder may tune exact shadow opacity, blur replacement backgrounds, connector geometry, and animation duration to match local styles, provided the above scope and anti-goals are respected.
- Verify all changed files against the explicit route exclusions before finalizing.
