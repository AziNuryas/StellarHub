'use client'

import { useEffect, useMemo, useState } from 'react'
import { Telescope } from 'lucide-react'
import { TonightsSky } from '@/components/sky/TonightsSky'
import { computeUpcomingEvents, DEFAULT_LOCATION, type SkyEvent, type ObserverLocation } from '@/lib/sky/events'
import { createClient } from '@/lib/supabase/client'
import { addSkyEventReminder, removeSkyEventReminder, fireDueSkyEventReminders } from '@/lib/sky/reminders'
import { BellRing, BellOff } from 'lucide-react'

const KIND_LABEL: Record<SkyEvent['kind'], string> = {
  'moon-phase': 'Fase bulan',
  'meteor-shower': 'Hujan meteor',
  'solar-eclipse': 'Gerhana matahari',
  'lunar-eclipse': 'Gerhana bulan',
  'opposition': 'Opposisi planet',
}

const KIND_COLOR: Record<SkyEvent['kind'], string> = {
  'moon-phase': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  'meteor-shower': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  'solar-eclipse': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'lunar-eclipse': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  'opposition': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  } catch { return iso.slice(0, 10) }
}

export default function SkyPage() {
  const location: ObserverLocation = DEFAULT_LOCATION
  const [events, setEvents] = useState<SkyEvent[]>([])
  const now = useMemo(() => new Date(), [])
  const supabase = useMemo(() => createClient(), [])
  const [userId, setUserId] = useState<string | null>(null)
  const [reminding, setReminding] = useState<Record<string, boolean>>({})

  useEffect(() => {
    try { setEvents(computeUpcomingEvents(now, 120, location)) } catch { setEvents([]) }
  }, [now, location])

  // Auth + kirim pengingat yang jatuh tempo (app-side; tanpa scheduler eksternal).
  useEffect(() => {
    let active = true
    supabase.auth.getUser().then(({ data }: any) => {
      const uid = data?.user?.id ?? null
      if (!active) return
      setUserId(uid)
      if (uid) fireDueSkyEventReminders(supabase, uid).catch(() => {})
    }).catch(() => {})
    return () => { active = false }
  }, [supabase])

  const toggleReminder = async (e: SkyEvent) => {
    if (!userId) return
    const on = !!reminding[e.id]
    setReminding(prev => ({ ...prev, [e.id]: !on }))
    const ok = on ? (await removeSkyEventReminder(supabase, userId, e.id), true) : await addSkyEventReminder(supabase, userId, e)
    if (!ok) setReminding(prev => ({ ...prev, [e.id]: on }))
  }

  return (
    <main className="min-h-screen bg-[#09090b] text-white pt-24 pb-16 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-2">
          <Telescope size={26} className="text-indigo-300" />
          <h1 className="text-2xl sm:text-3xl font-bold">Tonight&apos;s Sky &amp; Sky Events</h1>
        </div>
        <p className="text-zinc-400 text-sm mb-6 max-w-2xl">
          Fenomena langit malam ini &amp; kalender kejadian astronomi (hujan meteor, gerhana, opposisi planet, fase bulan).
          Dihitung offline dengan astronomy-engine; lokasi default pusat Indonesia. Sesuaikan lokasi di kartu di bawah.
        </p>

        <div className="mb-8"><TonightsSky /></div>

        <h2 className="text-lg font-bold mb-3">Kalender kejadian (120 hari ke depan)</h2>
        {events.length === 0 ? (
          <div className="text-zinc-500 text-sm rounded-xl border border-white/10 p-6">Tidak ada kejadian menonjol dalam rentang ini.</div>
        ) : (
          <ul className="space-y-2">
            {events.map(e => (
              <li key={e.id} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <span className={`shrink-0 text-[10px] uppercase tracking-wide px-2 py-1 rounded-md border ${KIND_COLOR[e.kind]}`}>{KIND_LABEL[e.kind]}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white">{e.title}</div>
                  <div className="text-[12px] text-zinc-400">{fmtDate(e.date)}</div>
                  <div className="text-[12px] text-zinc-500 mt-0.5">{e.note}</div>
                </div>
                {userId && (
                  <button
                    onClick={() => toggleReminder(e)}
                    title={reminding[e.id] ? 'Batalkan pengingat' : 'Ingatkan saya (24 jam sebelum)'}
                    className={`shrink-0 p-1.5 rounded-lg border ${reminding[e.id] ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300' : 'border-white/10 text-zinc-400 hover:text-white'}`}
                  >
                    {reminding[e.id] ? <BellRing size={14} /> : <BellOff size={14} />}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11px] text-zinc-600 mt-6">
          Catatan: waktu ditampilkan sesuai zona perangkat; penanggalan event memakai hari UTC. Kondisi cuaca, ketinggian, dan kondisi langit memengaruhi visibilitas aktual.
        </p>
      </div>
    </main>
  )
}
