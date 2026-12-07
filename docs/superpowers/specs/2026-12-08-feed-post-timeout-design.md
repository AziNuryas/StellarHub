# Feed Post Timeout Handling — Design

**Date:** 2026-12-08
**Status:** Awaiting approval

## Intent
Avoid losing a user's post draft or encouraging duplicate posts when the network times out after a create request may already have reached Supabase.

## Approaches
- **Treat timeout as an unknown outcome (recommended):** keep the composer content and attachments, show a clear message that the result is uncertain, and let the user inspect/retry deliberately. This avoids assuming that a client timeout canceled server-side work.
- **Cancel the request on timeout:** gives a faster failure state, but a network abort cannot guarantee the server did not already commit the post; cancellation handling must be verified across Supabase client behavior.

## Goals
- On definite success, keep current success toast and clear the composer.
- On timeout/unknown outcome, do not clear the text or attachments; explain that the post may still have been created and advise checking the feed before retrying.
- Keep scope limited to feed post creation and composer success/failure handling.

## Non-goals / constraints
- Do not alter database schema, image upload semantics, or other feed mutations.
- Do not claim exactly-once post creation; no idempotency key currently exists.
- Do not clear draft on any failure path.

## Design
Make post creation communicate success/failure to `ComposeBox` instead of swallowing errors. Only clear the composer when `handlePost` confirms the complete operation succeeded. Distinguish timeout/unknown outcome from definite failure in the user message; preserve the draft for both. Do not automatically retry the insert or reload the page.

## Acceptance checks
- A definite successful post clears the composer and displays success.
- A failed or timed-out post keeps text, uploaded-file selections, and image URL intact.
- A timeout message says the result may be uncertain and does not imply the post definitely failed.
- Existing page routing and ordinary composer submission remain functional.
