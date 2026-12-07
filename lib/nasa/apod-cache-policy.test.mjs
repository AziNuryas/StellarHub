import test from 'node:test'
import assert from 'node:assert/strict'
import { shouldUseCachedApod, APOD_FALLBACK_TTL_MS } from './apod-cache-policy.mjs'

const items = [{ date: '2026-12-07', title: 'Test APOD' }]
const now = 1_800_000_000_000

test('uses live cache data', () => {
  assert.equal(shouldUseCachedApod({ items, sourceStatus: 'live' }, 0, now), true)
})

test('uses stale-cache data', () => {
  assert.equal(shouldUseCachedApod({ items, sourceStatus: 'stale-cache' }, 0, now), true)
})

test('uses fallback data while it is fresh', () => {
  assert.equal(
    shouldUseCachedApod({ items, sourceStatus: 'fallback' }, now - 60_000, now),
    true
  )
})

test('retries after fallback cooldown expires', () => {
  assert.equal(
    shouldUseCachedApod({ items, sourceStatus: 'fallback' }, now - APOD_FALLBACK_TTL_MS, now),
    false
  )
})

test('ignores missing or empty cache', () => {
  assert.equal(shouldUseCachedApod(null, 0, now), false)
  assert.equal(shouldUseCachedApod({ items: [], sourceStatus: 'live' }, now, now), false)
})

test('ignores fallback cache without a timestamp', () => {
  assert.equal(shouldUseCachedApod({ items, sourceStatus: 'fallback' }, 0, now), false)
})
