import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)

function readSource(relativePath) {
  return readFileSync(new URL(relativePath, root), 'utf8')
}

test('translate route imports validation, rate limiting and auth/IP helpers', () => {
  const source = readSource('app/api/translate/route.ts')
  assert.match(source, /validateTranslatePayload/)
  assert.match(source, /createRateLimiter/)
  assert.match(source, /getClientIp/)
  assert.match(source, /hasSupabaseAuthCookie/)
})

test('translate route uses 60/min for users and 20/min for anonymous IPs', () => {
  const source = readSource('app/api/translate/route.ts')
  assert.match(source, /limit:\s*60\b/)
  assert.match(source, /limit:\s*20\b/)
  assert.match(source, /windowMs:\s*60_000\b/)
  assert.match(source, /Retry-After/)
})

test('translate route bounds both upstream fetches with an 8s timeout', () => {
  const source = readSource('app/api/translate/route.ts')
  const timeouts = source.match(/AbortSignal\.timeout\(\s*8000\s*\)/g) || []
  assert.ok(
    timeouts.length >= 2,
    'DeepL and MyMemory fetches must both use AbortSignal.timeout(8000)',
  )
})

test('translate route does not leak raw errors or a public DeepL key', () => {
  const source = readSource('app/api/translate/route.ts')
  assert.doesNotMatch(source, /\be\.message\b/)
  assert.doesNotMatch(source, /NEXT_PUBLIC_DEEPL_API_KEY/)
  assert.match(source, /Terjemahan gagal diproses/)
  assert.match(source, /Terlalu banyak permintaan terjemahan\. Coba lagi sebentar\./)
})

test('translate route calls supabase.auth.getUser() only behind the auth-cookie check', () => {
  const source = readSource('app/api/translate/route.ts')
  const guardIndex = source.search(/if\s*\(\s*hasSupabaseAuthCookie\(/)
  const getUserIndex = source.indexOf('auth.getUser()')

  assert.ok(guardIndex >= 0, 'auth-cookie guard must exist')
  assert.ok(getUserIndex >= 0, 'supabase.auth.getUser() must be used')
  assert.ok(
    getUserIndex > guardIndex,
    'getUser() must run after the auth-cookie guard, never for anonymous callers',
  )
})

test('feed translate handler checks res.ok and surfaces the server error', () => {
  const source = readSource('app/feed/page.tsx')
  assert.match(source, /if\s*\(!res\.ok\)\s*throw new Error\(/)
  assert.match(source, /payload\?\.error/)
})

test('nasa translateText checks res.ok and throws so the toast can surface', () => {
  const source = readSource('app/nasa/page.tsx')
  const start = source.indexOf('async function translateText')
  const end = source.indexOf('interface NasaInitialCache')
  assert.ok(start >= 0 && end > start, 'translateText must exist before NasaInitialCache')

  const fn = source.slice(start, end)
  assert.match(fn, /if\s*\(!res\.ok\)/)
  assert.match(fn, /throw new Error/)
  assert.doesNotMatch(fn, /catch\s*\{\s*return text/)
})

test('explore translate handler already checks res.ok', () => {
  const source = readSource('app/explore/page.tsx')
  assert.match(source, /if\s*\(!titleRes\.ok \|\| !summaryRes\.ok\)/)
})
