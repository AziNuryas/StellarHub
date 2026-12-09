import test from 'node:test'
import assert from 'node:assert/strict'
import { validateObservationForm } from './form-validation.mjs'

const validInput = {
  object_name: '  M42  ',
  observed_at: '2026-12-09T20:00',
  visibility: 'private',
}

test('accepts a minimal private log and trims the object name', () => {
  const { errors, values } = validateObservationForm(validInput)
  assert.deepEqual(errors, {})
  assert.equal(values.object_name, 'M42')
  assert.equal(values.visibility, 'private')
  assert.equal(values.share_exact_location, false)
})

test('defaults visibility to private when omitted', () => {
  const { values } = validateObservationForm({ ...validInput, visibility: undefined })
  assert.equal(values.visibility, 'private')
})

test('rejects a missing object name', () => {
  const { errors } = validateObservationForm({ ...validInput, object_name: '   ' })
  assert.ok(errors.object_name)
})

test('rejects an invalid observed_at', () => {
  const { errors } = validateObservationForm({ ...validInput, observed_at: 'not-a-date' })
  assert.ok(errors.observed_at)
})

test('rejects a missing observed_at', () => {
  const { errors } = validateObservationForm({ ...validInput, observed_at: '' })
  assert.ok(errors.observed_at)
})

test('rejects Bortle values outside 1-9', () => {
  const { errors } = validateObservationForm({ ...validInput, bortle_scale: '10' })
  assert.ok(errors.bortle_scale)
})

test('rejects non-numeric Bortle values', () => {
  const { errors } = validateObservationForm({ ...validInput, bortle_scale: 'dark' })
  assert.ok(errors.bortle_scale)
})

test('accepts a valid Bortle value', () => {
  const { errors, values } = validateObservationForm({ ...validInput, bortle_scale: '4' })
  assert.deepEqual(errors, {})
  assert.equal(values.bortle_scale, '4')
})

test('requires latitude and longitude together', () => {
  const { errors } = validateObservationForm({ ...validInput, latitude: '-6.9' })
  assert.ok(errors.coordinates)
})

test('rejects out-of-range coordinates', () => {
  const { errors } = validateObservationForm({
    ...validInput,
    latitude: '120',
    longitude: '107',
  })
  assert.ok(errors.coordinates)
})

test('requires coordinates before sharing exact location', () => {
  const { errors } = validateObservationForm({
    ...validInput,
    share_exact_location: true,
    latitude: '-6.9',
  })
  assert.ok(errors.share_exact_location)
})

test('allows exact-location sharing with complete coordinates', () => {
  const { errors, values } = validateObservationForm({
    ...validInput,
    share_exact_location: true,
    latitude: '-6.9',
    longitude: '107.6',
  })
  assert.deepEqual(errors, {})
  assert.equal(values.share_exact_location, true)
  assert.equal(values.latitude, '-6.9')
})

test('rejects arbitrary visibility values by defaulting to private', () => {
  const { values } = validateObservationForm({ ...validInput, visibility: 'admin' })
  assert.equal(values.visibility, 'private')
})