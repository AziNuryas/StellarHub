import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(
  new URL('../../app/notifications/page.tsx', import.meta.url),
  'utf8',
)

test('notifications page removes its realtime channel on unmount', () => {
  assert.match(source, /let channel[^\n]*= null/)
  assert.match(
    source,
    /return \(\) => \{\s*active = false;?\s*if \(channel\) supabase\.removeChannel\(channel\)/s,
  )
})

test('realtime handlers stop updating state after unmount', () => {
  assert.match(source, /if \(!active\) return/)
})
