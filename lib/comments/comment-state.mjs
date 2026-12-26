/**
 * Pure helpers for comments, comment likes and one-level replies.
 *
 * Comments are flat rows linked by `parent_id`; a comment with `parent_id`
 * is a reply to that root comment. Reply-to-reply is not supported — the UI
 * only ever writes the root comment id as parent_id.
 */

export const MAX_COMMENT_LENGTH = 2000;

export function validateCommentText(text) {
  const content = typeof text === 'string' ? text.trim() : '';
  if (!content) return { ok: false, error: 'Komentar tidak boleh kosong.', content: '' };
  if (content.length > MAX_COMMENT_LENGTH) {
    return { ok: false, error: `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter.`, content: '' };
  }
  return { ok: true, error: null, content };
}

/** Normalize a raw comment row (with embedded profiles / comment_likes). */
export function normalizeComment(row) {
  const profiles = Array.isArray(row?.profiles) ? row.profiles[0] : row?.profiles;
  const likes = Array.isArray(row?.comment_likes) ? row.comment_likes : [];
  return {
    id: row.id,
    content: row.content,
    created_at: row.created_at,
    user_id: row.user_id,
    post_id: row.post_id,
    parent_id: row.parent_id ?? null,
    profiles: {
      username: profiles?.username ?? 'Anonymous',
      avatar_url: profiles?.avatar_url ?? null,
    },
    comment_likes: likes.map((l) => ({ id: l.id, user_id: l.user_id })),
  };
}

/** Optimistically add/remove the current user's like on a comment row. */
export function applyCommentLike(comment, userId, liked) {
  const likes = Array.isArray(comment.comment_likes) ? comment.comment_likes : [];
  const without = likes.filter((l) => l.user_id !== userId);

  if (!liked) {
    return without.length === likes.length ? comment : { ...comment, comment_likes: without };
  }
  if (without.length !== likes.length) return comment;

  return { ...comment, comment_likes: [...likes, { id: `optimistic-${userId}`, user_id: userId }] };
}

/**
 * Group a flat list of comments into threads: roots sorted by created_at
 * ascending, each with its replies (also ascending) under `replies`.
 * Replies whose parent is not in the list are surfaced as roots so nothing
 * disappears when a parent is deleted.
 *
 * When `pageSize` is given, only the newest `pageSize * page` roots are kept
 * (newest roots first, returned in chronological order) and the caller can
 * show a "load more" control using `totalRoots`.
 */
export function buildThreads(comments, page = 1, pageSize = 0) {
  const list = Array.isArray(comments) ? comments : [];
  const byId = new Map(list.map((c) => [c.id, c]));
  const roots = [];
  const replies = new Map();

  for (const c of list) {
    const parentId = c.parent_id && byId.has(c.parent_id) ? c.parent_id : null;
    if (parentId) {
      if (!replies.has(parentId)) replies.set(parentId, []);
      replies.get(parentId).push(c);
    } else {
      roots.push(c);
    }
  }

  const sortedRoots = [...roots].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  const totalRoots = sortedRoots.length;
  let visibleRoots = sortedRoots;
  if (pageSize > 0) {
    const take = Math.max(1, page) * pageSize;
    visibleRoots = sortedRoots.slice(Math.max(0, totalRoots - take));
  }

  const threads = visibleRoots.map((root) => ({
    ...root,
    replies: [...(replies.get(root.id) || [])].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    ),
  }));

  return { threads, totalRoots, hiddenRoots: totalRoots - visibleRoots.length };
}

/** True when the comment (or one of its replies) is authored by userId. */
export function canDeleteComment(comment, userId) {
  if (!userId) return false;
  if (comment.user_id === userId) return true;
  return (comment.replies || []).some((r) => r.user_id === userId);
}
