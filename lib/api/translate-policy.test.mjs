import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_TEXT_LENGTH,
  MAX_BODY_BYTES,
  ALLOWED_TARGET_LANGS,
  normalizeTargetLang,
  validateTranslatePayload,
  getClientIp,
  hasSupabaseAuthCookie,
} from './translate-policy.mjs'

test('translate policy constants match the documented limits', () => {
  assert.equal(MAX_TEXT_LENGTH, 5000)
  assert.equal(MAX_BODY_BYTES, 32_000)
  assert.deepEqual(ALLOWED_TARGET_LANGS, ['ID'])
})

test('normalizeTargetLang defaults missing/empty values to ID', () => {
  assert.equal(normalizeTargetLang(undefined), 'ID')
  assert.equal(normalizeTargetLang(null), 'ID')
  assert.equal(normalizeTargetLang(''), 'ID')
  assert.equal(normalizeTargetLang('   '), 'ID')
})

test('normalizeTargetLang accepts ID case-insensitively', () => {
  assert.equal(normalizeTargetLang('ID'), 'ID')
  assert.equal(normalizeTargetLang('id'), 'ID')
  assert.equal(normalizeTargetLang(' Id '), 'ID')
})

test('normalizeTargetLang rejects unsupported or non-string values', () => {
  assert.equal(normalizeTargetLang('FR'), null)
  assert.equal(normalizeTargetLang('EN'), null)
  assert.equal(normalizeTargetLang(42), null)
  assert.equal(normalizeTargetLang({}), null)
})

test('validateTranslatePayload rejects non-object payloads', () => {
  for (const payload of [null, undefined, 'hello', 42, []]) {
    const result = validateTranslatePayload(payload)
    assert.equal(result.ok, false)
    assert.equal(result.status, 400)
    assert.equal(typeof result.error, 'string')
  }
})

test('validateTranslatePayload rejects missing, blank and non-string text', () => {
  for (const text of [undefined, null, '', '   ', 42, {}, []]) {
    const result = validateTranslatePayload({ text })
    assert.equal(result.ok, false)
    assert.equal(result.status, 400)
    assert.equal(typeof result.error, 'string')
  }
})

test('validateTranslatePayload accepts exactly 5000 characters', () => {
  const text = 'a'.repeat(MAX_TEXT_LENGTH)
  const result = validateTranslatePayload({ text })
  assert.equal(result.ok, true)
  assert.equal(result.text, text)
  assert.equal(result.targetLang, 'ID')
})

test('validateTranslatePayload rejects 5001 characters with 413', () => {
  const result = validateTranslatePayload({ text: 'a'.repeat(MAX_TEXT_LENGTH + 1) })
  assert.equal(result.ok, false)
  assert.equal(result.status, 413)
  assert.equal(typeof result.error, 'string')
})

test('validateTranslatePayload defaults target language to ID', () => {
  const result = validateTranslatePayload({ text: 'hello' })
  assert.deepEqual(result, { ok: true, text: 'hello', targetLang: 'ID' })
})

test('validateTranslatePayload normalizes a lowercase target language', () => {
  const result = validateTranslatePayload({ text: 'hello', target_lang: 'id' })
  assert.deepEqual(result, { ok: true, text: 'hello', targetLang: 'ID' })
})

test('validateTranslatePayload rejects unsupported target languages', () => {
  const result = validateTranslatePayload({ text: 'hello', target_lang: 'FR' })
  assert.equal(result.ok, false)
  assert.equal(result.status, 400)
  assert.equal(typeof result.error, 'string')
})

test('validateTranslatePayload preserves the original text', () => {
  const text = '  Hello world  '
  const result = validateTranslatePayload({ text })
  assert.equal(result.ok, true)
  assert.equal(result.text, text)
})

test('getClientIp uses the first x-forwarded-for entry', () => {
  const headers = new Headers({
    'x-forwarded-for': '203.0.113.9, 70.41.3.18, 150.172.238.178',
    'x-real-ip': '198.51.100.4',
  })
  assert.equal(getClientIp(headers), '203.0.113.9')
})

test('getClientIp falls back to x-real-ip', () => {
  const headers = new Headers({ 'x-real-ip': '198.51.100.4' })
  assert.equal(getClientIp(headers), '198.51.100.4')
})

test('getClientIp skips an empty forwarded entry and uses x-real-ip', () => {
  const headers = new Headers({
    'x-forwarded-for': ' , 70.41.3.18',
    'x-real-ip': '198.51.100.4',
  })
  assert.equal(getClientIp(headers), '198.51.100.4')
})

test('getClientIp returns unknown when no IP headers exist', () => {
  assert.equal(getClientIp(new Headers()), 'unknown')
  assert.equal(getClientIp(undefined), 'unknown')
})

function cookieJar(...names) {
  return {
    getAll() {
      return names.map((name) => ({ name, value: 'x' }))
    },
  }
}

test('hasSupabaseAuthCookie detects the standard Supabase auth cookie', () => {
  assert.equal(hasSupabaseAuthCookie(cookieJar('sb-project-auth-token')), true)
})

test('hasSupabaseAuthCookie detects chunked Supabase auth cookies', () => {
  assert.equal(
    hasSupabaseAuthCookie(
      cookieJar('sb-project-auth-token.0', 'sb-project-auth-token.1'),
    ),
    true,
  )
})

test('hasSupabaseAuthCookie ignores unrelated cookies', () => {
  assert.equal(hasSupabaseAuthCookie(cookieJar('theme', 'sb-project-code-verifier')), false)
  assert.equal(hasSupabaseAuthCookie(cookieJar()), false)
  assert.equal(hasSupabaseAuthCookie(undefined), false)
})

test('hasSupabaseAuthCookie accepts plain arrays and cookie maps', () => {
  assert.equal(hasSupabaseAuthCookie([{ name: 'sb-project-auth-token.2' }]), true)
  assert.equal(hasSupabaseAuthCookie({ 'sb-project-auth-token': 'v' }), true)
  assert.equal(hasSupabaseAuthCookie([{ name: 'unrelated' }]), false)
})
