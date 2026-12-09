/**
 * Pengaturan pengingat Sky Events. Pengiriman notifikasi jatuh tempo dilakukan
 * oleh trusted database scheduler; client hanya membuat/menghapus pengingat.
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
