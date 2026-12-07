export const APOD_FALLBACK_TTL_MS = 5 * 60 * 1000

/**
 * Decide whether cached APOD data can be shown immediately on mount.
 *
 * Live and stale-cache responses stay usable. Curated fallback data is used
 * only for a short cooldown, so a later visit retries NASA instead of pinning
 * the fallback forever.
 *
 * @param {{ items?: unknown[], sourceStatus?: string } | null | undefined} cached
 * @param {number | undefined} dataUpdatedAt
 * @param {number} now
 * @returns {boolean}
 */
export function shouldUseCachedApod(cached, dataUpdatedAt, now = Date.now()) {
  if (!cached || !Array.isArray(cached.items) || cached.items.length === 0) return false
  if (cached.sourceStatus !== 'fallback') return true
  return now - (dataUpdatedAt || 0) < APOD_FALLBACK_TTL_MS
}
