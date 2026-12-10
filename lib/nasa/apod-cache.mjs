const ALLOWED_PARAMS = ['count', 'date', 'end_date', 'start_date', 'thumbs']

/**
 * Builds a deterministic cache key from allowed APOD query parameters.
 * Unknown params (including api_key) are ignored so keys stay stable.
 * @param {URLSearchParams} searchParams
 * @returns {string}
 */
export function buildApodCacheKey(searchParams) {
  const normalized = new URLSearchParams()
  for (const key of ALLOWED_PARAMS) {
    const value = searchParams.get(key)
    if (value !== null) {
      normalized.set(key, value)
    }
  }
  return normalized.toString()
}
