import test from 'node:test'
import assert from 'node:assert/strict'
import { buildApodCacheKey } from './apod-cache.mjs'

test('buildApodCacheKey: normalizes allowed params in deterministic sorted order and ignores others', () => {
  const paramsA = new URLSearchParams('thumbs=true&end_date=2024-02-10&api_key=SECRET&start_date=2024-02-01&foo=bar')
  const paramsB = new URLSearchParams('start_date=2024-02-01&thumbs=true&end_date=2024-02-10&baz=123')

  const keyA = buildApodCacheKey(paramsA)
  const keyB = buildApodCacheKey(paramsB)

  assert.equal(keyA, keyB)
  assert.equal(keyA, 'end_date=2024-02-10&start_date=2024-02-01&thumbs=true')
})

test('buildApodCacheKey: handles date, count, and empty searchParams', () => {
  assert.equal(buildApodCacheKey(new URLSearchParams()), '')
  assert.equal(
    buildApodCacheKey(new URLSearchParams('date=2024-02-09&count=5')),
    'count=5&date=2024-02-09'
  )
})
