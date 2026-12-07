import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveSafeRedirect } from './safe-redirect.mjs'

const origin = 'https://stellarhub.example'

test('keeps a normal relative path', () => {
  assert.equal(resolveSafeRedirect('/feed', origin), '/feed')
})

test('keeps path, query, and hash on the same origin', () => {
  assert.equal(
    resolveSafeRedirect('/settings?tab=account#security', origin),
    '/settings?tab=account#security',
  )
})

test('rejects protocol-relative redirects', () => {
  assert.equal(resolveSafeRedirect('//evil.example', origin), '/feed')
})

test('rejects backslash redirects that browsers normalize to another host', () => {
  assert.equal(resolveSafeRedirect('/\\evil.example', origin), '/feed')
})

test('rejects absolute URLs to another origin', () => {
  assert.equal(resolveSafeRedirect('https://evil.example/feed', origin), '/feed')
})

test('rejects javascript and other non-path schemes', () => {
  assert.equal(resolveSafeRedirect('javascript:alert(1)', origin), '/feed')
})

test('rejects missing or malformed values', () => {
  assert.equal(resolveSafeRedirect(null, origin), '/feed')
  assert.equal(resolveSafeRedirect('', origin), '/feed')
  assert.equal(resolveSafeRedirect('/\\', origin), '/feed')
})
