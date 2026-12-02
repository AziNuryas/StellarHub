import test from 'node:test'
import assert from 'node:assert/strict'
import { createApodCache } from './apod-cache.mjs'

test('apodCache.buildKey: normalizes allowed params in deterministic sorted order and ignores others', () => {
  const cache = createApodCache()
  const paramsA = new URLSearchParams('thumbs=true&end_date=2024-02-10&api_key=SECRET&start_date=2024-02-01&foo=bar')
  const paramsB = new URLSearchParams('start_date=2024-02-01&thumbs=true&end_date=2024-02-10&baz=123')

  const keyA = cache.buildKey(paramsA)
  const keyB = cache.buildKey(paramsB)

  assert.equal(keyA, keyB)
  assert.equal(keyA, 'end_date=2024-02-10&start_date=2024-02-01&thumbs=true')
})

test('apodCache.buildKey: handles date, count, and empty searchParams', () => {
  const cache = createApodCache()
  assert.equal(cache.buildKey(new URLSearchParams()), '')
  assert.equal(
    cache.buildKey(new URLSearchParams('date=2024-02-09&count=5')),
    'count=5&date=2024-02-09'
  )
})

test('apodCache.get/set: returns null on miss and { data, cachedAt } on hit', () => {
  const cache = createApodCache()
  assert.equal(cache.get('date=2024-02-09'), null)

  const payload = { date: '2024-02-09', title: 'APOD' }
  cache.set('date=2024-02-09', payload)

  const hit = cache.get('date=2024-02-09')
  assert.ok(hit !== null)
  assert.deepEqual(hit.data, payload)
  assert.equal(typeof hit.cachedAt, 'number')
})
