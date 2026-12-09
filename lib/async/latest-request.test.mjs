import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createLatestRequest } from './latest-request.mjs'

const exploreSource = readFileSync(
  new URL('../../app/explore/page.tsx', import.meta.url),
  'utf8',
)

test('only the most recently started request is current', () => {
  const gate = createLatestRequest()
  const first = gate.begin()
  assert.equal(gate.isLatest(first), true)

  const second = gate.begin()
  assert.equal(gate.isLatest(first), false)
  assert.equal(gate.isLatest(second), true)
})

test('search changes are fetched only through the debounced effect', () => {
  const clearSearch = exploreSource.match(/const clearSearch = \(\) => \{[\s\S]*?\n  \}/)?.[0]
  const handleTagClick = exploreSource.match(/const handleTagClick = \(tag: string\) => \{[\s\S]*?\n  \}/)?.[0]

  assert.ok(clearSearch, 'clearSearch block should exist')
  assert.ok(handleTagClick, 'handleTagClick block should exist')
  assert.doesNotMatch(clearSearch, /fetchExploreContent/)
  assert.doesNotMatch(handleTagClick, /fetchExploreContent/)
})

test('explore ignores responses from superseded requests', () => {
  assert.match(exploreSource, /isLatest\(/)
})
