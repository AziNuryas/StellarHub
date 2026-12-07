# Feed Post Timeout Handling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve the user's feed post draft when the create operation fails or times out with an unknown outcome.

**Architecture:** Make `handlePost` report whether posting completed successfully, and have the composer clear its state only on success. Treat request timeout as an uncertain result, retain all composer state, and show clear guidance without automatic retry or reload.

**Tech Stack:** Next.js, React, TypeScript, existing Supabase client.

**Spec:** `docs/superpowers/specs/2026-12-08-feed-post-timeout-design.md`

## Global Constraints
- On definite success, keep current success toast and clear the composer.
- On timeout/unknown outcome, do not clear the text or attachments; explain that the post may still have been created and advise checking the feed before retrying.
- Do not alter database schema, image upload semantics, or other feed mutations.
- Do not claim exactly-once post creation; no idempotency key currently exists.
- Do not clear draft on any failure path.

## Review Focus
- Timeout after insert request starts: draft remains and message does not claim definite failure.
- Definite insert error: draft remains and failure is communicated.
- Upload or metadata failure: within this scope, ensure it does not accidentally make the composer clear on failure; avoid expanding into atomic upload redesign.
- Success: composer clears and success toast remains.
- `share_text` route cleanup must not execute if `handlePost` reports failure.

---

### Task 1: Preserve feed composer content on failed/uncertain post

**Files:**
- Modify: `app/feed/page.tsx` (`ComposeBox` submit and `handlePost` / `onPost` callback)
- Test: add focused test(s) if an existing test runner can be used without installing new dependencies; otherwise document test limitation and verify with TypeScript/build.

**Interfaces:**
- `ComposeBox.onPost` should resolve to a success indicator (`boolean`) or throw on failure; choose one consistent contract and apply to its single caller.
- `handlePost` must distinguish successful completion from timeout and definite errors.

- [ ] **Step 1: Add a failing regression test for composer retention on failed submission**
  - Assert text and selected image draft are retained when `onPost` reports failure.
  - Assert they clear only when `onPost` reports success.
- [ ] **Step 2: Run the regression test and confirm it fails for current behavior**
- [ ] **Step 3: Implement the minimal success/failure contract**
  - Clear composer only after explicit success.
  - Preserve text, files/previews, and URL on failure.
  - For timeout, show an uncertainty message advising the user to check the feed before retrying; do not auto-retry or reload.
  - Ensure `router.replace('/feed')` runs only after successful posting.
- [ ] **Step 4: Run regression test, `npx tsc --noEmit`, and `npm run build`**
- [ ] **Step 5: Inspect diff and report exact verification results; do not commit or deploy**
