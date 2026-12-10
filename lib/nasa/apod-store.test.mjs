import test from 'node:test'
import assert from 'node:assert/strict'
import { createApodStore } from './apod-store.mjs'

function fakeClient({ row = null, readError = null, writeError = null } = {}) {
  const calls = { upsert: null, onConflict: null, key: null }
  return {
    calls,
    from(table) {
      calls.table = table
      return {
        select(columns) {
          calls.columns = columns
          return {
            eq(column, value) {
              calls.key = [column, value]
              return {
                async maybeSingle() {
                  return { data: row, error: readError }
                },
              }
            },
          }
        },
        async upsert(values, options) {
          calls.upsert = values
          calls.onConflict = options?.onConflict
          return { error: writeError }
        },
      }
    },
  }
}

test('apodStore.read: returns the cached payload for a key', async () => {
  const payload = { date: '2024-02-09', title: 'APOD' }
  const client = fakeClient({ row: { payload } })
  const store = createApodStore(client)

  const result = await store.read('date=2024-02-09')

  assert.deepEqual(result, { payload, error: null })
  assert.equal(client.calls.table, 'apod_cache')
  assert.deepEqual(client.calls.key, ['cache_key', 'date=2024-02-09'])
})

test('apodStore.read: missing row yields null payload without error', async () => {
  const store = createApodStore(fakeClient())
  assert.deepEqual(await store.read('date=2024-02-09'), { payload: null, error: null })
})

test('apodStore.read: database errors are returned, not thrown', async () => {
  const store = createApodStore(fakeClient({ readError: { message: 'boom' } }))
  assert.deepEqual(await store.read('date=2024-02-09'), { payload: null, error: 'boom' })
})

test('apodStore.read: a throwing client is contained', async () => {
  const store = createApodStore({ from() { throw new Error('offline') } })
  assert.deepEqual(await store.read('x'), { payload: null, error: 'offline' })
})

test('apodStore.write: upserts payload on cache_key conflict', async () => {
  const client = fakeClient()
  const store = createApodStore(client)
  const payload = { date: '2024-02-09' }

  const result = await store.write('date=2024-02-09', payload)

  assert.deepEqual(result, { error: null })
  assert.equal(client.calls.upsert.cache_key, 'date=2024-02-09')
  assert.deepEqual(client.calls.upsert.payload, payload)
  assert.equal(typeof client.calls.upsert.fetched_at, 'string')
  assert.equal(client.calls.onConflict, 'cache_key')
})

test('apodStore.write: write errors are returned, not thrown', async () => {
  const store = createApodStore(fakeClient({ writeError: { message: 'denied' } }))
  assert.deepEqual(await store.write('x', {}), { error: 'denied' })
})
