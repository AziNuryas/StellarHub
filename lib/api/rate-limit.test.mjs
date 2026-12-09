import test from 'node:test'
import assert from 'node:assert/strict'
import { createRateLimiter } from './rate-limit.mjs'

function makeClock(start = 0) {
  let current = start
  return {
    now: () => current,
    advance(ms) {
      current += ms
    },
  }
}

test('rate limiter allows exactly the configured limit, then rejects', () => {
  const clock = makeClock()
  const limiter = createRateLimiter({ limit: 3, windowMs: 1000, now: clock.now })

  assert.deepEqual(limiter.check('ip:a'), { allowed: true, remaining: 2, retryAfterMs: 0 })
  assert.deepEqual(limiter.check('ip:a'), { allowed: true, remaining: 1, retryAfterMs: 0 })
  assert.deepEqual(limiter.check('ip:a'), { allowed: true, remaining: 0, retryAfterMs: 0 })

  const rejected = limiter.check('ip:a')
  assert.equal(rejected.allowed, false)
  assert.equal(rejected.remaining, 0)
  assert.equal(rejected.retryAfterMs, 1000)
})

test('rate limiter reports the remaining time until the window resets', () => {
  const clock = makeClock()
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: clock.now })

  assert.equal(limiter.check('ip:a').allowed, true)
  clock.advance(250)
  assert.equal(limiter.check('ip:a').retryAfterMs, 750)

  clock.advance(749)
  assert.equal(limiter.check('ip:a').allowed, false)
  assert.equal(limiter.check('ip:a').retryAfterMs, 1)
})

test('rate limiter resets after the window elapses', () => {
  const clock = makeClock()
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: clock.now })

  assert.equal(limiter.check('ip:a').allowed, true)
  assert.equal(limiter.check('ip:a').allowed, false)

  clock.advance(1000)
  assert.equal(limiter.check('ip:a').allowed, true)
})

test('rate limiter tracks keys independently', () => {
  const clock = makeClock()
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: clock.now })

  assert.equal(limiter.check('ip:a').allowed, true)
  assert.equal(limiter.check('ip:a').allowed, false)
  assert.equal(limiter.check('ip:b').allowed, true)
  assert.equal(limiter.check('user:1').allowed, true)
})

test('rate limiter prunes/evicts entries past maxEntries', () => {
  const clock = makeClock()
  const limiter = createRateLimiter({
    limit: 1,
    windowMs: 1000,
    maxEntries: 2,
    now: clock.now,
  })

  assert.equal(limiter.check('ip:a').allowed, true)
  assert.equal(limiter.check('ip:b').allowed, true)
  // Adding a third key forces pruning; the oldest entry (ip:a) is evicted.
  assert.equal(limiter.check('ip:c').allowed, true)
  assert.equal(limiter.check('ip:a').allowed, true)
})
