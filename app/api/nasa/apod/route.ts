import { NextRequest, NextResponse } from 'next/server'
import { readJsonResponse } from '@/lib/nasa/read-json-response.mjs'
import { createApodCache } from '@/lib/nasa/apod-cache.mjs'
import { getClientIp } from '@/lib/api/translate-policy.mjs'
import { createRateLimiter } from '@/lib/api/rate-limit.mjs'

const NASA_KEY =
  process.env.NASA_API_KEY ||
  process.env.NEXT_PUBLIC_NASA_API_KEY ||
  'DEMO_KEY'

const apodCache = createApodCache()

// Public route: cap per-IP traffic so an anonymous client cannot exhaust the
// NASA key quota by cycling through arbitrary dates/ranges.
const apodLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 })
const RATE_LIMIT_MESSAGE = 'Terlalu banyak permintaan. Coba lagi sebentar.'

function serveStaleOrError(cacheKey: string, msg: string, status: number) {
  const cached = apodCache.get(cacheKey)
  if (cached) {
    return NextResponse.json(cached.data, {
      headers: { 'X-NASA-APOD-Source': 'stale-cache' },
    })
  }
  return NextResponse.json({ msg }, { status })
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

  let cacheKey = ''
  try {
    const { searchParams } = new URL(req.url)
    cacheKey = apodCache.buildKey(searchParams)
    const nasaUrl = new URL('https://api.nasa.gov/planetary/apod')
    nasaUrl.searchParams.set('api_key', NASA_KEY)

    for (const key of ['date', 'start_date', 'end_date', 'thumbs', 'count']) {
      const value = searchParams.get(key)
      if (value !== null) {
        nasaUrl.searchParams.set(key, value)
      }
    }

    const res = await fetch(nasaUrl.toString(), {
      next: { revalidate: 3600 },
    })
    const parsed = await readJsonResponse(res)

    if (!parsed.ok) {
      const errData = parsed.data as { msg?: string; error?: { message?: string } } | null
      const msg =
        errData?.msg ||
        errData?.error?.message ||
        `Terjadi kesalahan pada API NASA (HTTP ${parsed.status})`
      if (parsed.status >= 500 || !parsed.status) {
        return serveStaleOrError(cacheKey, msg, 503)
      }
      return NextResponse.json({ msg }, { status: parsed.status })
    }

    if (parsed.data === null) {
      return serveStaleOrError(cacheKey, 'Respons dari API NASA tidak valid', 503)
    }

    apodCache.set(cacheKey, parsed.data)
    return NextResponse.json(parsed.data)
  } catch (error: any) {
    return serveStaleOrError(
      cacheKey,
      error?.message || 'Gagal terhubung ke NASA',
      503
    )
  }
}
