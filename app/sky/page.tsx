'use client'

import { useEffect, useMemo, useState } from 'react'
import { Telescope, CalendarDays } from 'lucide-react'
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

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  } catch { return iso.slice(0, 10) }
}

function dateParts(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return { day, month: MONTH_SHORT[(month || 1) - 1], year }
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
    <main className="min-h-screen bg-[var(--bg)] px-4 pb-24 pt-20 text-[var(--text)]">
      <div className="mx-auto w-full max-w-[1100px]">
        <header className="mb-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[rgba(129,140,248,0.15)] bg-[rgba(129,140,248,0.08)] px-3 py-1.5">
            <Telescope size={12} className="text-[var(--accent)]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent)]">Sky</span>
          </div>
          <h1
            className="gradient-text text-[32px] font-extrabold leading-tight sm:text-[40px]"
            style={{ fontFamily: "'Archivo Black', sans-serif" }}
          >
            Tonight&apos;s Sky
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-2)]">
            Kondisi langit malam ini dan kalender fenomena astronomi 120 hari ke depan, dihitung lokal untuk lokasi pilihanmu.
          </p>
        </header>

        <section aria-labelledby="tonight-heading" className="mb-10">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]" style={{ fontFamily: "'Archivo Black', sans-serif" }}>
                Kondisi saat ini
              </p>
              <h2 id="tonight-heading" className="mt-1 text-lg font-bold">Langit malam ini</h2>
            </div>
            <span className="hidden text-xs text-[var(--text-muted)] sm:block">Data mengikuti lokasi yang dipilih</span>
          </div>
          <TonightsSky />
        </section>

        <section aria-labelledby="events-heading">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]" style={{ fontFamily: "'Archivo Black', sans-serif" }}>
                <CalendarDays size={12} /> Yang akan datang
              </p>
              <h2 id="events-heading" className="mt-1 text-lg font-bold">Kalender fenomena</h2>
            </div>
            <span className="rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
              120 hari ke depan
            </span>
          </div>

          {events.length === 0 ? (
            <div className="surface px-6 py-10 text-center text-sm text-[var(--text-muted)]">
              Tidak ada kejadian menonjol dalam rentang ini.
            </div>
          ) : (
            <ol className="space-y-2.5">
              {events.map(e => {
                const { day, month } = dateParts(e.date)
                return (
                  <li
                    key={e.id}
                    className="flex items-start gap-3 rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:gap-5 sm:p-5"
                  >
                    <div className="hidden w-14 shrink-0 flex-col items-center rounded-2xl bg-[var(--bg-elevated)] px-2 py-2.5 sm:flex">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{month}</span>
                      <span className="text-xl font-bold leading-tight">{day}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${KIND_COLOR[e.kind]}`}>
                          {KIND_LABEL[e.kind]}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">{fmtDate(e.date)}</span>
                      </div>
                      <h3 className="text-[15px] font-semibold sm:text-base">{e.title}</h3>
                      <p className="mt-1 text-[13px] leading-6 text-[var(--text-2)]">{e.note}</p>
                    </div>

                    {userId && (
                      <button
                        type="button"
                        onClick={() => toggleReminder(e)}
                        title={reminding[e.id] ? 'Batalkan pengingat' : 'Ingatkan saya (24 jam sebelum)'}
                        aria-label={reminding[e.id] ? `Batalkan pengingat ${e.title}` : `Ingatkan saya untuk ${e.title}`}
                        aria-pressed={!!reminding[e.id]}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                          reminding[e.id]
                            ? 'border-[rgba(129,140,248,0.35)] bg-[var(--accent-dim)] text-[var(--accent)]'
                            : 'border-[var(--border)] bg-white/[0.04] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {reminding[e.id] ? <BellRing size={15} /> : <BellOff size={15} />}
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
          )}

          <p className="mt-5 text-xs leading-5 text-[var(--text-muted)]">
            Waktu ditampilkan sesuai zona perangkat; tanggal event memakai hari UTC. Cuaca, ketinggian, dan kondisi langit dapat memengaruhi visibilitas aktual.
          </p>
        </section>
      </div>
    </main>
  )
}
