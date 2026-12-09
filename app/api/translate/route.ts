import { NextRequest, NextResponse } from 'next/server'
import { readJsonResponse } from '@/lib/nasa/read-json-response.mjs'
import {
  MAX_BODY_BYTES,
  getClientIp,
  hasSupabaseAuthCookie,
  validateTranslatePayload,
} from '@/lib/api/translate-policy.mjs'
import { createRateLimiter } from '@/lib/api/rate-limit.mjs'
import { createClient } from '@/lib/supabase/server'

const DEEPL_KEY = process.env.DEEPL_API_KEY || ''
const DEEPL_BASE = DEEPL_KEY.endsWith(':fx')
  ? 'https://api-free.deepl.com'
  : 'https://api.deepl.com'

const RATE_LIMIT_MESSAGE = 'Terlalu banyak permintaan terjemahan. Coba lagi sebentar.'
const GENERIC_ERROR_MESSAGE = 'Terjemahan gagal diproses'
const BODY_TOO_LARGE_MESSAGE = 'Permintaan terlalu besar. Maksimal 32 KB.'
const INVALID_JSON_MESSAGE = 'Body permintaan harus berupa JSON yang valid.'

const userLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 })
const ipLimiter = createRateLimiter({ limit: 20, windowMs: 60_000 })

async function translateWithMyMemory(text: string, targetLang: string): Promise<string> {
  const lang = targetLang.toLowerCase() || 'id'
  const res = await fetch(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=en|${encodeURIComponent(lang)}`,
    { signal: AbortSignal.timeout(8000) },
  )
  const parsed = await readJsonResponse(res)
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
    return text
  }
  const data = parsed.data as { responseData?: { translatedText?: string } }
  return data.responseData?.translatedText || text
}

async function readLimitedBody(
  req: NextRequest,
): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const contentLength = req.headers.get('content-length')
  if (contentLength) {
    const declared = Number(contentLength)
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: BODY_TOO_LARGE_MESSAGE }
    }
  }

  if (!req.body) return { ok: true, text: '' }

  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue

      total += value.byteLength
      if (total > MAX_BODY_BYTES) {
        await reader.cancel()
        return { ok: false, status: 413, error: BODY_TOO_LARGE_MESSAGE }
      }

      chunks.push(value)
    }
  } catch (error) {
    console.error('Translate body read failed:', error)
    return { ok: false, status: 400, error: INVALID_JSON_MESSAGE }
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }

  return { ok: true, text: new TextDecoder().decode(bytes) }
}

async function resolveRateLimit(req: NextRequest) {
  const ip = getClientIp(req.headers)

  if (hasSupabaseAuthCookie(req.cookies)) {
    try {
      const supabase = await createClient()
      const { data, error } = await supabase.auth.getUser()
      if (!error && data?.user?.id) {
        return { key: `user:${data.user.id}`, limiter: userLimiter }
      }
    } catch (error) {
      console.error('Translate auth lookup failed:', error)
    }
  }

  return { key: `ip:${ip}`, limiter: ipLimiter }
}

export async function POST(req: NextRequest) {
  try {
    const body = await readLimitedBody(req)
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: body.status })
    }

    const { key, limiter } = await resolveRateLimit(req)
    const rate = limiter.check(key)
    if (!rate.allowed) {
      const retryAfterSeconds = Math.max(1, Math.ceil(rate.retryAfterMs / 1000))
      return NextResponse.json(
        { error: RATE_LIMIT_MESSAGE },
        { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
      )
    }

    let payload: unknown
    try {
      payload = JSON.parse(body.text)
    } catch {
      return NextResponse.json({ error: INVALID_JSON_MESSAGE }, { status: 400 })
    }

    const validation = validateTranslatePayload(payload)
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: validation.status })
    }

    const { text, targetLang } = validation

    // If no DeepL key, fallback to MyMemory (free, no key needed)
    if (!DEEPL_KEY) {
      const translated = await translateWithMyMemory(text, targetLang)
      return NextResponse.json({
        translated,
        engine: 'mymemory',
      })
    }

    // DeepL translation
    const res = await fetch(`${DEEPL_BASE}/v2/translate`, {
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${DEEPL_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [text],
        target_lang: targetLang,
        source_lang: 'EN',
      }),
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error('DeepL error:', res.status, errText.slice(0, 500))
      const translated = await translateWithMyMemory(text, targetLang)
      return NextResponse.json({
        translated,
        engine: 'mymemory-fallback',
      })
    }

    const parsed = await readJsonResponse(res)
    const data = parsed.data as { translations?: Array<{ text?: string }> } | null
    const translated = data?.translations?.[0]?.text || text

    return NextResponse.json({ translated, engine: 'deepl' })
  } catch (error) {
    console.error('Translation API error:', error)
    return NextResponse.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 })
  }
}
