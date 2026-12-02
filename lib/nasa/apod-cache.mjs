const ALLOWED_PARAMS = ['count', 'date', 'end_date', 'start_date', 'thumbs']

/**
 * Creates an in-memory stale cache for NASA APOD responses keyed by normalized query params.
 */
export function createApodCache() {
  const store = new Map()

  /**
   * Builds a deterministic cache key from allowed APOD query parameters.
   * @param {URLSearchParams} searchParams
   * @returns {string}
   */
  function buildKey(searchParams) {
    const normalized = new URLSearchParams()
    for (const key of ALLOWED_PARAMS) {
      const value = searchParams.get(key)
      if (value !== null) {
        normalized.set(key, value)
      }
    }
    return normalized.toString()
  }

  /**
   * Retrieves a cached APOD entry by key, or null on miss.
   * @param {string} key
   * @returns {{ data: any, cachedAt: number } | null}
   */
  function get(key) {
    return store.get(key) ?? null
  }

  /**
   * Stores an APOD response payload under the given key with a timestamp.
   * @param {string} key
   * @param {any} data
   */
  function set(key, data) {
    store.set(key, { data, cachedAt: Date.now() })
  }

  return { buildKey, get, set }
}
