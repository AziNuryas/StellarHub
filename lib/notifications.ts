export type NotificationType = 'like' | 'comment' | 'follow'

interface CreateNotificationParams {
  supabase: any
  userId?: string | null
  actorId?: string | null
  type: NotificationType
  postId?: string | null
  commentId?: string | null
  message: string
}

/**
 * Best-effort notification insert. Skips self-notifications and never throws
 * so primary social actions (like, comment, follow) always succeed.
 */
export async function createNotification({
  supabase,
  userId,
  actorId,
  type,
  postId = null,
  commentId = null,
  message,
}: CreateNotificationParams): Promise<void> {
  if (!supabase || !userId || !actorId || userId === actorId) return

  try {
    await supabase.from('notifications').insert({
      user_id: userId,
      actor_id: actorId,
      type,
      post_id: postId,
      comment_id: commentId,
      message,
      is_read: false,
    })
  } catch (err) {
    console.warn('Notification insert skipped:', err)
  }
}
