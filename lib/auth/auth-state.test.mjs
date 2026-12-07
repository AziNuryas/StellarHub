import test from 'node:test'
import assert from 'node:assert/strict'
import { applyAuthStateEvent } from './auth-state.mjs'

const user = { id: 'user-1', email: 'tester@example.com' }

function createHarness() {
  const calls = []
  return {
    calls,
    handlers: {
      onUser: (sessionUser) => calls.push(['user', sessionUser.id]),
      onSignedOut: () => calls.push(['signed-out']),
      scheduleProfileRefresh: (sessionUser) => calls.push(['schedule', sessionUser.id]),
    },
  }
}

test('SIGNED_IN updates the user synchronously and defers profile refresh', () => {
  const harness = createHarness()
  const result = applyAuthStateEvent('SIGNED_IN', { user }, harness.handlers)

  assert.equal(result, undefined, 'handler must stay synchronous inside Supabase auth lock')
  assert.deepEqual(harness.calls, [
    ['user', 'user-1'],
    ['schedule', 'user-1'],
  ])
})

test('TOKEN_REFRESHED and USER_UPDATED follow the same safe path', () => {
  for (const event of ['TOKEN_REFRESHED', 'USER_UPDATED']) {
    const harness = createHarness()
    const result = applyAuthStateEvent(event, { user }, harness.handlers)
    assert.equal(result, undefined)
    assert.deepEqual(harness.calls, [
      ['user', 'user-1'],
      ['schedule', 'user-1'],
    ])
  }
})

test('SIGNED_OUT clears the user synchronously', () => {
  const harness = createHarness()
  const result = applyAuthStateEvent('SIGNED_OUT', null, harness.handlers)

  assert.equal(result, undefined)
  assert.deepEqual(harness.calls, [['signed-out']])
})

test('INITIAL_SESSION and events without a user are ignored', () => {
  const harness = createHarness()
  assert.equal(applyAuthStateEvent('INITIAL_SESSION', { user }, harness.handlers), undefined)
  assert.equal(applyAuthStateEvent('SIGNED_IN', null, harness.handlers), undefined)
  assert.equal(applyAuthStateEvent('SIGNED_IN', {}, harness.handlers), undefined)
  assert.deepEqual(harness.calls, [])
})
