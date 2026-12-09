import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const pageSource = readFileSync(new URL('../../app/sky/page.tsx', import.meta.url), 'utf8')
const remindersSource = readFileSync(new URL('./reminders.ts', import.meta.url), 'utf8')

test('sky page does not invoke client-side delivery for system reminders', () => {
  assert.doesNotMatch(pageSource, /fireDueSkyEventReminders\s*\(/)
})

test('legacy client delivery helper is removed', () => {
  assert.doesNotMatch(remindersSource, /export async function fireDueSkyEventReminders/)
})
