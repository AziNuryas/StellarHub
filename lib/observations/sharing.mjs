// Client helpers for the share/unshare RPCs. RLS and ownership are enforced in
// the database; these helpers only shape the call and surface errors.

export async function shareObservation({ supabase, observation, userId }) {
  if (!supabase || !observation?.id) return { error: 'observation_id wajib ada.' }
  if (userId && observation.user_id && userId !== observation.user_id) {
    return { error: 'Anda hanya dapat berbagi catatan milik sendiri.' }
  }

  const { data, error } = await supabase.rpc('share_observation', { log_id: observation.id })
  if (error) return { error: error.message }
  return { postId: data }
}

export async function unshareObservation({ supabase, observation, userId }) {
  if (!supabase || !observation?.id) return { error: 'observation_id wajib ada.' }
  if (userId && observation.user_id && userId !== observation.user_id) {
    return { error: 'Anda hanya dapat membagikan catatan milik sendiri.' }
  }

  const { error } = await supabase.rpc('unshare_observation', { log_id: observation.id })
  if (error) return { error: error.message }
  return { postId: null }
}