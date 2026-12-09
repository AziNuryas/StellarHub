import test from 'node:test'
import assert from 'node:assert/strict'
import { shareObservation, unshareObservation } from './sharing.mjs'

function fakeSupabase(result) {
  const calls = []
  return {
    calls,
    rpc: async (name, args) => {
      calls.push({ name, args })
      return result
    },
  }
}

const observation = { id: 'log-1', user_id: 'user-1' }

test('shareObservation returns the new post id', async () => {
  const supabase = fakeSupabase({ data: 'post-1', error: null })
  const result = await shareObservation({ supabase, observation, userId: 'user-1' })
  assert.deepEqual(result, { postId: 'post-1' })
  assert.deepEqual(supabase.calls, [{ name: 'share_observation', args: { log_id: 'log-1' } }])
})

test('shareObservation surfaces RPC errors', async () => {
  const supabase = fakeSupabase({ data: null, error: { message: 'denied' } })
  const result = await shareObservation({ supabase, observation, userId: 'user-1' })
  assert.equal(result.error, 'denied')
  assert.equal(result.postId, undefined)
})

test('shareObservation rejects a missing id without calling RPC', async () => {
  const supabase = fakeSupabase({ data: 'post-1', error: null })
  const result = await shareObservation({ supabase, observation: {}, userId: 'user-1' })
  assert.ok(result.error)
  assert.equal(supabase.calls.length, 0)
})

test('shareObservation rejects another user log without calling RPC', async () => {
  const supabase = fakeSupabase({ data: 'post-1', error: null })
  const result = await shareObservation({ supabase, observation, userId: 'user-2' })
  assert.ok(result.error)
  assert.equal(supabase.calls.length, 0)
})

test('unshareObservation succeeds and returns no post id', async () => {
  const supabase = fakeSupabase({ data: null, error: null })
  const result = await unshareObservation({ supabase, observation, userId: 'user-1' })
  assert.deepEqual(result, { postId: null })
  assert.deepEqual(supabase.calls, [{ name: 'unshare_observation', args: { log_id: 'log-1' } }])
})

test('unshareObservation surfaces RPC errors', async () => {
  const supabase = fakeSupabase({ data: null, error: { message: 'not found' } })
  const result = await unshareObservation({ supabase, observation, userId: 'user-1' })
  assert.equal(result.error, 'not found')
})