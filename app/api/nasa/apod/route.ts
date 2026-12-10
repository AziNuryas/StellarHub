import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { readJsonResponse } from '@/lib/nasa/read-json-response.mjs'
import { buildApodCacheKey } from '@/lib/nasa/apod-cache.mjs'
import { createApodStore } from '@/lib/nasa/apod-store.mjs'
import { getClientIp } from '@/lib/api/translate-policy.mjs'
import { createRateLimiter } from '@/lib/api/rate-limit.mjs'

const NASA_KEY =
  process.env.NASA_API_KEY ||
  process.env.NEXT_PUBLIC_NASA_API_KEY ||
  'DEMO_KEY'

// Public route: cap per-IP traffic so an anonymous client cannot exhaust the
// NASA key quota by cycling through arbitrary dates/ranges.
const apodLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 })
const RATE_LIMIT_MESSAGE = 'Terlalu banyak permintaan. Coba lagi sebentar.'
const UPSTREAM_DOWN_MESSAGE =
  'API NASA APOD sedang gangguan. Coba lagi beberapa saat lagi.'

// NASA's gateway occasionally resets the APOD upstream, so a hung or 5xx
// request must not stall the route: bound each attempt and retry once.
const NASA_TIMEOUT_MS = 5000
const NASA_RETRY_TIMEOUT_MS = 2500
const TRANSIENT_STATUSES = new Set([502, 503, 504])

const SUCCESS_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400'
const STALE_CACHE = 'public, s-maxage=60, stale-while-revalidate=3600'
const DEFAULT_CACHE_KEY = 'default'

let apodStore: ReturnType<typeof createApodStore> | null | undefined

// The persistent cache lives in Supabase so it survives cold starts and
// instances. Without the service-role key the route still works, just without
// a fallback cache.
function getApodStore() {
  if (apodStore !== undefined) return apodStore
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    apodStore = null
    return apodStore
  }
  apodStore = createApodStore(
    createSupabaseClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  )
  return apodStore
}

async function serveStaleOrError(cacheKey: string, msg: string, status: number) {
  const store = getApodStore()
  if (store) {
    const cached = await store.read(cacheKey)
    if (cached.error) console.warn('APOD cache read failed:', cached.error)
    if (cached.payload) {
      return NextResponse.json(cached.payload, {
        headers: {
          'X-NASA-APOD-Source': 'stale-cache',
          'Cache-Control': STALE_CACHE,
        },
      })
    }
  }
  return NextResponse.json(
    { msg },
    {
      status,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    },
  )
}

async function requestApod(url: string): Promise<Response> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(NASA_TIMEOUT_MS),
    })
    if (!TRANSIENT_STATUSES.has(res.status)) return res
    await res.body?.cancel().catch(() => {})
  } catch (error: any) {
    console.warn('APOD upstream attempt failed:', error?.name || error?.message)
  }

  // One short retry: NASA's gateway resets are often momentary.
  return fetch(url, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(NASA_RETRY_TIMEOUT_MS),
  })
}

export async function GET(req: NextRequest) {
  const rate = apodLimiter.check(`ip:${getClientIp(req.headers)}`)
  if (!rate.allowed) {
    const retryAfterSeconds = Math.max(1, Math.ceil(rate.retryAfterMs / 1000))
    return NextResponse.json(
      { msg: RATE_LIMIT_MESSAGE },
      { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
    )
  }

  let cacheKey = DEFAULT_CACHE_KEY
  try {
    const { searchParams } = new URL(req.url)
    cacheKey = buildApodCacheKey(searchParams) || DEFAULT_CACHE_KEY
    const nasaUrl = new URL('https://api.nasa.gov/planetary/apod')
    nasaUrl.searchParams.set('api_key', NASA_KEY)

    for (const key of ['date', 'start_date', 'end_date', 'thumbs', 'count']) {
      const value = searchParams.get(key)
      if (value !== null) {
        nasaUrl.searchParams.set(key, value)
      }
    }

    const res = await requestApod(nasaUrl.toString())
    const parsed = await readJsonResponse(res)

    if (!parsed.ok) {
      const errData = parsed.data as { msg?: string; error?: { message?: string } } | null
      // 429 means NASA's key quota is exhausted: stale data beats an error.
      const upstreamDown =
        parsed.status >= 500 || !parsed.status || parsed.status === 429
      if (upstreamDown) {
        console.warn('APOD upstream unavailable:', parsed.status, parsed.text.slice(0, 200))
      }
      const msg = upstreamDown
        ? UPSTREAM_DOWN_MESSAGE
        : errData?.msg ||
          errData?.error?.message ||
          `Terjadi kesalahan pada API NASA (HTTP ${parsed.status})`
      if (upstreamDown) {
        return serveStaleOrError(cacheKey, msg, 503)
      }
      return NextResponse.json({ msg }, { status: parsed.status })
    }

    if (parsed.data === null) {
      return serveStaleOrError(cacheKey, 'Respons dari API NASA tidak valid', 503)
    }

    const store = getApodStore()
    if (store) {
      const { error } = await store.write(cacheKey, parsed.data)
      if (error) console.warn('APOD cache write failed:', error)
    }

    return NextResponse.json(parsed.data, {
      headers: {
        'X-NASA-APOD-Source': 'live',
        'Cache-Control': SUCCESS_CACHE,
      },
    })
  } catch (error: any) {
    const timedOut =
      error?.name === 'TimeoutError' || error?.name === 'AbortError'
    return serveStaleOrError(
      cacheKey,
      timedOut ? UPSTREAM_DOWN_MESSAGE : error?.message || 'Gagal terhubung ke NASA',
      503,
    )
  }
}
