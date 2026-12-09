export const MAX_TEXT_LENGTH = 5000
export const MAX_BODY_BYTES = 32_000
export const ALLOWED_TARGET_LANGS = ['ID']

/**
 * @typedef {{ ok: true, text: string, targetLang: string }} ValidTranslatePayload
 * @typedef {{ ok: false, status: number, error: string }} InvalidTranslatePayload
 */

const MESSAGES = {
  invalidBody: 'Body permintaan tidak valid',
  nonStringText: 'Teks terjemahan harus berupa string',
  blankText: 'Teks terjemahan wajib diisi',
  textTooLong: 'Teks terlalu panjang. Maksimal 5000 karakter.',
  unsupportedTargetLang: 'Bahasa tujuan tidak didukung',
}

/**
 * @param {unknown} value
 * @returns {'ID' | null}
 */
export function normalizeTargetLang(value) {
  if (value === undefined || value === null) return 'ID'
  if (typeof value !== 'string') return null

  const normalized = value.trim().toUpperCase()
  if (!normalized) return 'ID'

  return ALLOWED_TARGET_LANGS.includes(normalized) ? normalized : null
}

/**
 * @param {unknown} payload
 * @returns {ValidTranslatePayload | InvalidTranslatePayload}
 */
export function validateTranslatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, status: 400, error: MESSAGES.invalidBody }
  }

  const { text, target_lang } = payload

  if (typeof text !== 'string') {
    return { ok: false, status: 400, error: MESSAGES.nonStringText }
  }

  if (!text.trim()) {
    return { ok: false, status: 400, error: MESSAGES.blankText }
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, status: 413, error: MESSAGES.textTooLong }
  }

  const targetLang = normalizeTargetLang(target_lang)
  if (!targetLang) {
    return { ok: false, status: 400, error: MESSAGES.unsupportedTargetLang }
  }

  return { ok: true, text, targetLang }
}

function readHeader(headers, name) {
  if (!headers) return null

  if (typeof headers.get === 'function') {
    const value = headers.get(name)
    return typeof value === 'string' ? value : null
  }

  if (typeof headers === 'object') {
    const value = headers[name] ?? headers[name.toLowerCase()]
    return typeof value === 'string' ? value : null
  }

  return null
}

/**
 * @param {unknown} headers
 * @returns {string}
 */
export function getClientIp(headers) {
  const forwarded = readHeader(headers, 'x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }

  const realIp = readHeader(headers, 'x-real-ip')
  if (realIp && realIp.trim()) return realIp.trim()

  return 'unknown'
}

function getCookieNames(cookies) {
  if (!cookies) return []

  if (typeof cookies.getAll === 'function') {
    return cookies
      .getAll()
      .map((cookie) => cookie?.name)
      .filter((name) => typeof name === 'string')
  }

  if (Array.isArray(cookies)) {
    return cookies
      .map((cookie) => (typeof cookie === 'string' ? cookie : cookie?.name))
      .filter((name) => typeof name === 'string')
  }

  if (typeof cookies === 'object') {
    return Object.keys(cookies)
  }

  return []
}

/**
 * @param {unknown} cookies
 * @returns {boolean}
 */
export function hasSupabaseAuthCookie(cookies) {
  return getCookieNames(cookies).some((name) => name.includes('-auth-token'))
}
