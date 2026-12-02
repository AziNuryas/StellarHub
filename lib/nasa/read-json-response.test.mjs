import test from 'node:test'
import assert from 'node:assert/strict'
import { readJsonResponse } from './read-json-response.mjs'

test('readJsonResponse: 503 plain-text upstream is not JSON -> no throw', async () => {
  const res = new Response(
    'upstream connect error or disconnect/reset before headers. reset reason: connection timeout',
    { status: 503 }
  )
  const r = await readJsonResponse(res)
  assert.equal(r.ok, false)
  assert.equal(r.status, 503)
  assert.equal(r.data, null)
  assert.match(r.text, /^upstream /)
})

test('readJsonResponse: 200 JSON returns parsed data', async () => {
  const res = new Response(JSON.stringify({ date: '2024-02-09', title: 'APOD' }), { status: 200 })
  const r = await readJsonResponse(res)
  assert.equal(r.ok, true)
  assert.equal(r.status, 200)
  assert.deepEqual(r.data, { date: '2024-02-09', title: 'APOD' })
})

test('readJsonResponse: 200 invalid JSON -> data null, no throw', async () => {
  const res = new Response('not json at all', { status: 200 })
  const r = await readJsonResponse(res)
  assert.equal(r.ok, true)
  assert.equal(r.data, null)
  assert.equal(r.text, 'not json at all')
})

test('readJsonResponse: empty body -> data null', async () => {
  const res = new Response(null, { status: 204 })
  const r = await readJsonResponse(res)
  assert.equal(r.data, null)
  assert.equal(r.text, '')
})
