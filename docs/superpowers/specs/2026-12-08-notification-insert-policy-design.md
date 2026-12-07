# Notification Insert Policy Hardening — Design

**Date:** 2026-12-08
**Status:** Awaiting approval

## Intent
Prevent authenticated clients from fabricating arbitrary or system notifications for other users while preserving the app's existing social notification behavior.

## Approaches
- **Tighten RLS in a forward-only migration (recommended):** allow authenticated actor inserts only for `like`, `comment`, and `follow`, still requiring `auth.uid() = actor_id` and a different recipient. Remove authenticated self/system insert policy; trusted `SECURITY DEFINER` scheduler and service role retain their separate trusted paths. Minimal and enforced at the database boundary.
- **Move social notification writes to trusted server endpoints:** stronger validation against the underlying like/comment/follow action, but expands scope to multiple application flows and server-side APIs.

## Goals
- Keep existing client-generated `like`, `comment`, and `follow` notifications working.
- Reject other client-selected notification types, including `sky_event` and null-actor self notifications.
- Add a new migration; never modify already-applied migrations.
- Verify allow/deny cases against local Supabase before considering production deployment.

## Non-goals / constraints
- This does not prove a corresponding social action exists; clients may still fabricate one of the three allowed social types unless separate backend validation is added.
- Do not touch production without an explicit deployment confirmation.
- Do not alter update/read/delete policies in this change.

## Design
Add a new migration dropping the broad `insert as actor` and `insert system reminder` policies and creating a replacement insert policy with `WITH CHECK (auth.uid() = actor_id AND auth.uid() <> user_id AND type IN ('like', 'comment', 'follow'))`. The trusted scheduler's security-definer path is not granted to authenticated users and is unaffected by RLS as its owner.

## Acceptance checks
- Authenticated actor can insert a `like`, `comment`, or `follow` notification to another user.
- Authenticated actor cannot insert an arbitrary type, `sky_event`, a self-notification, or a null-actor system notification.
- Trusted scheduler/service role path remains capable of system notification inserts.
- Existing notifications remain readable and no existing migrations are edited.
