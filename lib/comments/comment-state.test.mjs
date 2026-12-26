import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_COMMENT_LENGTH,
  validateCommentText,
  normalizeComment,
  applyCommentLike,
  buildThreads,
  canDeleteComment,
} from './comment-state.mjs';

const row = (id, overrides = {}) => ({
  id,
  content: `content ${id}`,
  created_at: `2026-12-2${id}T00:00:00Z`,
  user_id: 'user-1',
  post_id: 'post-1',
  parent_id: null,
  profiles: { username: 'alice', avatar_url: null },
  comment_likes: [],
  ...overrides,
});

test('validateCommentText trims and rejects empty or oversized comments', () => {
  assert.deepEqual(validateCommentText('  hi  '), { ok: true, error: null, content: 'hi' });
  assert.equal(validateCommentText('   ').ok, false);
  assert.equal(validateCommentText('').ok, false);
  assert.equal(validateCommentText(null).ok, false);
  assert.equal(validateCommentText('x'.repeat(MAX_COMMENT_LENGTH + 1)).ok, false);
  assert.equal(validateCommentText('x'.repeat(MAX_COMMENT_LENGTH)).ok, true);
});

test('normalizeComment handles embedded profile arrays and missing likes', () => {
  const normalized = normalizeComment({
    id: 'c1',
    content: 'yo',
    created_at: '2026-12-26T00:00:00Z',
    user_id: 'u1',
    post_id: 'p1',
    profiles: [{ username: 'bob', avatar_url: 'a.png' }],
  });
  assert.equal(normalized.profiles.username, 'bob');
  assert.equal(normalized.parent_id, null);
  assert.deepEqual(normalized.comment_likes, []);
});

test('applyCommentLike adds and removes a like without mutating the source', () => {
  const comment = { id: 'c1', comment_likes: [{ id: 'l1', user_id: 'other' }] };

  const liked = applyCommentLike(comment, 'me', true);
  assert.equal(liked.comment_likes.length, 2);
  assert.ok(liked.comment_likes.some((l) => l.user_id === 'me'));
  assert.equal(comment.comment_likes.length, 1);

  const already = { ...comment, comment_likes: [...comment.comment_likes, { id: 'l2', user_id: 'me' }] };
  assert.equal(applyCommentLike(already, 'me', true).comment_likes.length, 2);

  const unliked = applyCommentLike(liked, 'me', false);
  assert.equal(unliked.comment_likes.length, 1);
  assert.equal(applyCommentLike(comment, 'me', false), comment);
});

test('buildThreads nests replies under their parent and keeps chronological order', () => {
  const list = [
    row('1', { created_at: '2026-12-21T00:00:00Z' }),
    row('2', { created_at: '2026-12-22T00:00:00Z', parent_id: '1' }),
    row('3', { created_at: '2026-12-23T00:00:00Z' }),
  ];
  const { threads, totalRoots } = buildThreads(list);

  assert.equal(totalRoots, 2);
  assert.deepEqual(threads.map((t) => t.id), ['1', '3']);
  assert.deepEqual(threads[0].replies.map((r) => r.id), ['2']);
  assert.deepEqual(threads[1].replies, []);
});

test('buildThreads surfaces orphaned replies as roots instead of dropping them', () => {
  const orphans = [row('9', { parent_id: 'missing-parent' })];
  const { threads, totalRoots } = buildThreads(orphans);
  assert.equal(totalRoots, 1);
  assert.equal(threads[0].id, '9');
});

test('buildThreads paginates the newest root comments only', () => {
  const list = ['1', '2', '3', '4', '5'].map((n) => row(n));
  const page1 = buildThreads(list, 1, 2);
  assert.deepEqual(page1.threads.map((t) => t.id), ['4', '5']);
  assert.equal(page1.hiddenRoots, 3);

  const page2 = buildThreads(list, 2, 2);
  assert.deepEqual(page2.threads.map((t) => t.id), ['2', '3', '4', '5']);
  assert.equal(page2.hiddenRoots, 1);
});

test('canDeleteComment allows the author or a reply author, never others', () => {
  const thread = { user_id: 'u1', replies: [{ user_id: 'u2' }] };
  assert.equal(canDeleteComment(thread, 'u1'), true);
  assert.equal(canDeleteComment(thread, 'u2'), true);
  assert.equal(canDeleteComment(thread, 'u3'), false);
  assert.equal(canDeleteComment(thread, null), false);
});
