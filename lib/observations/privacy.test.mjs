import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeSharedObservation } from './privacy.mjs'

const baseLog = {
  id: 'log-1',
  user_id: 'user-1',
  object_name: 'M42',
  object_catalog_id: 'M42',
  object_type: 'nebula',
  observed_at: '2026-12-09T20:00:00.000Z',
  location_name: 'Bandung',
  latitude: -6.9,
  longitude: 107.6,
  share_exact_location: true,
  bortle_scale: 4,
  seeing: 'good',
  transparency: 'average',
  private_notes: 'never expose this',
  shared_notes: 'visible note',
  equipment: '80mm refractor',
  image_url: 'https://example.com/m42.jpg',
  exif: { gps: 'should not leak' },
  visibility: 'shared',
  post_id: 'post-1',
  created_at: '2026-12-09T20:01:00.000Z',
  updated_at: '2026-12-09T20:02:00.000Z',
}

test('returns null for a private log', () => {
  assert.equal(sanitizeSharedObservation({ ...baseLog, visibility: 'private' }), null)
})

test('returns null for an empty or missing log', () => {
  assert.equal(sanitizeSharedObservation(null), null)
  assert.equal(sanitizeSharedObservation(undefined), null)
})

test('omits private notes and EXIF from shared output', () => {
  const safe = sanitizeSharedObservation(baseLog)
  assert.equal(safe.private_notes, undefined)
  assert.equal(safe.exif, undefined)
  assert.equal('private_notes' in safe, false)
  assert.equal('exif' in safe, false)
})

test('preserves shared notes and approved metadata', () => {
  const safe = sanitizeSharedObservation(baseLog)
  assert.equal(safe.shared_notes, 'visible note')
  assert.equal(safe.object_name, 'M42')
  assert.equal(safe.equipment, '80mm refractor')
  assert.equal(safe.bortle_scale, 4)
  assert.equal(safe.image_url, 'https://example.com/m42.jpg')
})

test('nulls coordinates unless exact location is shared', () => {
  const safe = sanitizeSharedObservation({ ...baseLog, share_exact_location: false })
  assert.equal(safe.latitude, null)
  assert.equal(safe.longitude, null)
})

test('includes coordinates when exact location is shared', () => {
  const safe = sanitizeSharedObservation(baseLog)
  assert.equal(safe.latitude, -6.9)
  assert.equal(safe.longitude, 107.6)
})

test('does not mutate the input log', () => {
  const snapshot = JSON.parse(JSON.stringify(baseLog))
  sanitizeSharedObservation(baseLog)
  assert.deepEqual(baseLog, snapshot)
})