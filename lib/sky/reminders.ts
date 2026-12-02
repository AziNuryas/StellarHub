/**
 * Pengingat Sky Events — simpan di `sky_event_reminders`, kirim pengingat
 * ke `notifications` (reuse sistem notifikasi) saat jatuh tempo.
 * Best-effort: tidak pernah throw; butuh tabel + RLS dari supabase/migrations
 * dan pengguna terautentikasi. Tanpa scheduler eksternal, pemeriksaan
 * dilakukan saat app dibuka (app-side), dan/atau pg_cron (lihat migration).
 */
import type { SkyEvent } from './events'

const DEFAULT_LEAD_MS = 24 * 60 * 60 * 1000 // ingatkan 24 jam sebelum

export async function addSkyEventReminder(
  supabase: any,
  userId: string | null | undefined,
  event: SkyEvent,
  leadMs: number = DEFAULT_LEAD_MS
): Promise<boolean> {
  if (!supabase || !userId) return false
  const eventAt = new Date(event.date)
  if (isNaN(eventAt.getTime())) return false
  const remindAt = new Date(eventAt.getTime() - leadMs)
  try {
    const { error } = await supabase.from('sky_event_reminders').upsert(
      {
        user_id: userId,
        event_key: event.id,
        kind: event.kind,
        title: event.title,
        event_at: eventAt.toISOString(),
        remind_at: remindAt.toISOString(),
        note: event.note,
        sent_at: null,
      },
      { onConflict: 'user_id,event_key' }
    )
    return !error
  } catch {
    return false
  }
}

export async function removeSkyEventReminder(supabase: any, userId: string | null | undefined, eventId: string): Promise<void> {
  if (!supabase || !userId) return
  try { await supabase.from('sky_event_reminders').delete().eq('user_id', userId).eq('event_key', eventId) } catch { /* ignore */ }
}

/** Kirim pengingat yang jatuh tempo → notifications. Best-effort. Returns count sent. */
export async function fireDueSkyEventReminders(supabase: any, userId: string | null | undefined): Promise<number> {
  if (!supabase || !userId) return 0
  try {
    const nowIso = new Date().toISOString()
    const { data: due, error } = await supabase
      .from('sky_event_reminders')
      .select('id,title,note,event_key,kind')
      .eq('user_id', userId)
      .is('sent_at', null)
      .lte('remind_at', nowIso)

    if (error || !due || due.length === 0) return 0

    const rows = due.map((r: any) => ({
      user_id: userId,
      actor_id: null,
      type: 'sky_event',
      message: `${r.title ?? 'Sky event'} — ${r.note ?? 'lihat Tonight’s Sky'}`,
      is_read: false,
    }))

    const { error: insErr } = await supabase.from('notifications').insert(rows)
    if (insErr) return 0

    const ids = due.map((r: any) => r.id)
    await supabase.from('sky_event_reminders').update({ sent_at: nowIso }).in('id', ids)
    return due.length
  } catch {
    return 0
  }
}
