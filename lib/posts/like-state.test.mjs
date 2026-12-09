import test from 'node:test'
import assert from 'node:assert/strict'
import { applyLike } from './like-state.mjs'

const post = {
  id: 'post-1',
  likes: [{ id: 'like-1', user_id: 'other-user' }],
}

test('adds a like and increments the visible count', () => {
  const next = applyLike(post, 'user-1', true)
  assert.equal(next.likes.length, 2)
  assert.ok(next.likes.some((like) => like.user_id === 'user-1'))
  assert.equal(post.likes.length, 1, 'must not mutate the original post')
})

test('does not duplicate a like from the same user', () => {
  const alreadyLiked = { ...post, likes: [...post.likes, { id: 'like-2', user_id: 'user-1' }] }
  const next = applyLike(alreadyLiked, 'user-1', true)
  assert.equal(next.likes.length, 2)
})

test('removes the user like and decrements the visible count', () => {
  const liked = { ...post, likes: [...post.likes, { id: 'like-2', user_id: 'user-1' }] }
  const next = applyLike(liked, 'user-1', false)
  assert.equal(next.likes.length, 1)
  assert.ok(!next.likes.some((like) => like.user_id === 'user-1'))
})

test('removing a missing like leaves the list unchanged', () => {
  const next = applyLike(post, 'user-1', false)
  assert.equal(next.likes.length, 1)
})
