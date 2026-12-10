const TABLE = 'apod_cache'

/**
 * Creates a persistent APOD cache backed by the `apod_cache` table.
 * Reads and writes never throw: failures are returned so the route can log
 * them and keep serving NASA traffic.
 *
 * @param {{ from(table: string): any }} client Supabase client (service role)
 */
export function createApodStore(client) {
  /**
   * @param {string} cacheKey
   * @returns {Promise<{ payload: any, error: string | null }>}
   */
  async function read(cacheKey) {
    try {
      const { data, error } = await client
        .from(TABLE)
        .select('payload')
        .eq('cache_key', cacheKey)
        .maybeSingle()
      if (error) return { payload: null, error: error.message || 'cache read failed' }
      return { payload: data?.payload ?? null, error: null }
    } catch (error) {
      return { payload: null, error: error?.message || 'cache read failed' }
    }
  }

  /**
   * @param {string} cacheKey
   * @param {any} payload
   * @returns {Promise<{ error: string | null }>}
   */
  async function write(cacheKey, payload) {
    try {
      const { error } = await client
        .from(TABLE)
        .upsert(
          { cache_key: cacheKey, payload, fetched_at: new Date().toISOString() },
          { onConflict: 'cache_key' },
        )
      return { error: error?.message ?? null }
    } catch (error) {
      return { error: error?.message || 'cache write failed' }
    }
  }

  return { read, write }
}
