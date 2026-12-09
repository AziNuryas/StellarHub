export function applyLike(post, userId, liked) {
  const likes = Array.isArray(post.likes) ? post.likes : []
  const withoutUser = likes.filter((like) => like.user_id !== userId)

  if (!liked) {
    return withoutUser.length === likes.length ? post : { ...post, likes: withoutUser }
  }

  if (withoutUser.length !== likes.length) return post

  return {
    ...post,
    likes: [...likes, { id: `optimistic-${userId}`, user_id: userId }],
  }
}
