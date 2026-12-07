import test from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { applyAuthStateEvent } from './auth-state.mjs'

const url = 'https://example.supabase.co'
const key = 'anon-key'
const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const accessToken = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({
  sub: 'user-1',
  exp: Math.floor(Date.now() / 1000) + 3600,
  role: 'authenticated',
  aud: 'authenticated',
})}.sig`

function createFakeFetch(calls) {
  return (input) => {
    const target = typeof input === 'string' ? input : input.url
    calls.push(target)

    if (target.includes('/auth/v1/user')) {
      return Promise.resolve(new Response(JSON.stringify({
        id: 'user-1',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'tester@example.com',
        user_metadata: { username: 'tester' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    }

    if (target.includes('/rest/v1/profiles')) {
      return Promise.resolve(new Response(JSON.stringify(
        { id: 'user-1', username: 'tester' },
      ), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    }

    return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }
}

function withDeadline(promise, ms, label) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

test('deferred profile refresh does not deadlock the Supabase auth lock', async () => {
  const calls = []
  const supabase = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: createFakeFetch(calls) },
  })

  let currentUser = null
  let resolveProfile
  const profileDone = new Promise((resolve) => { resolveProfile = resolve })

  supabase.auth.onAuthStateChange((event, session) => {
    applyAuthStateEvent(event, session, {
      onUser: (sessionUser) => { currentUser = sessionUser },
      onSignedOut: () => { currentUser = null },
      scheduleProfileRefresh: (sessionUser) => {
        setTimeout(async () => {
          const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', sessionUser.id)
            .single()
          currentUser = { ...sessionUser, username: data?.username ?? sessionUser.email }
          resolveProfile()
        }, 0)
      },
    })
  })

  const signIn = await withDeadline(
    supabase.auth.setSession({ access_token: accessToken, refresh_token: 'refresh-1' }).then(() => 'ok'),
    2000,
    'setSession timed out while the auth callback was running',
  )
  assert.equal(signIn, 'ok', 'setSession must finish while the auth callback runs')

  const profile = await withDeadline(
    profileDone.then(() => 'ok'),
    2000,
    'deferred profile query timed out',
  )
  assert.equal(profile, 'ok', 'deferred profile query must finish after the lock is released')
  assert.equal(currentUser?.username, 'tester')
  assert.ok(calls.some((target) => target.includes('/rest/v1/profiles')))
})
