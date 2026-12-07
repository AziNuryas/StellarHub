/**
 * Apply a Supabase auth state event without awaiting database work inside
 * Supabase's auth lock.
 *
 * Supabase invokes `onAuthStateChange` callbacks while it holds an internal
 * lock (including during TOKEN_REFRESHED and SIGNED_IN). Awaiting a Supabase
 * query from the callback tries to re-acquire that lock and deadlocks every
 * later request that needs the session. This handler therefore stays fully
 * synchronous: it updates the user from the session immediately and lets the
 * caller defer profile enrichment until after the lock is released.
 *
 * @param {string} event
 * @param {{ user?: { id?: string } } | null | undefined} session
 * @param {{
 *   onUser: (sessionUser: any) => void,
 *   onSignedOut: () => void,
 *   scheduleProfileRefresh: (sessionUser: any) => void,
 * }} handlers
 * @returns {void}
 */
export function applyAuthStateEvent(event, session, handlers) {
  if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
    if (session?.user) {
      handlers.onUser(session.user)
      handlers.scheduleProfileRefresh(session.user)
    }
    return
  }

  if (event === 'SIGNED_OUT') {
    handlers.onSignedOut()
  }
}
