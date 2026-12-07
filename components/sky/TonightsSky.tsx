'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Moon, Sunrise, Sunset, Sparkles, MapPin, Loader2 } from 'lucide-react'
import { computeTonight, DEFAULT_LOCATION, type ObserverLocation, type TonightSky } from '@/lib/sky/events'

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return '—'
  }
}

function Metric({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[var(--border-2)] bg-[var(--bg-elevated)] p-4">
      <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-muted)]">{icon} {label}</div>
      <div className="mt-2 text-[15px] font-semibold text-[var(--text)]">{children}</div>
    </div>
  )
}

export function TonightsSky() {
  const [location, setLocation] = useState<ObserverLocation>(DEFAULT_LOCATION)
  const [locating, setLocating] = useState(false)
  const [now] = useState(() => new Date())

  // Optional GPS — requires user permission; falls back to default location.
  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, elevation: pos.coords.altitude ?? 0 })
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  const [data, setData] = useState<TonightSky | null>(null)
  useEffect(() => {
    try {
      setData(computeTonight(now, location))
    } catch {
      setData(null)
    }
  }, [now, location])

  const illum = data?.moon.illuminationPercent ?? 0

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-dim)] text-[var(--accent)]">
            <Sparkles size={16} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Ringkasan langit</h2>
            <p className="text-[11px] text-[var(--text-muted)]">Malam ini · dihitung secara lokal</p>
          </div>
        </div>
        <button
          type="button"
          onClick={useMyLocation}
          className="flex min-h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-2)] transition-colors hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          title="Gunakan lokasi perangkat"
          aria-label={location === DEFAULT_LOCATION ? 'Gunakan lokasi perangkat' : `Lokasi dipilih ${location.latitude.toFixed(1)}, ${location.longitude.toFixed(1)}; ubah ke lokasi perangkat`}
        >
          {locating ? <Loader2 size={13} className="animate-spin" /> : <MapPin size={13} />}
          <span>{locating ? 'Mencari lokasi…' : location === DEFAULT_LOCATION ? 'Gunakan lokasi saya' : `${location.latitude.toFixed(1)}°, ${location.longitude.toFixed(1)}°`}</span>
        </button>
      </div>

      {!data ? (
        <div className="rounded-2xl border border-[var(--border-2)] bg-[var(--bg-elevated)] px-4 py-8 text-center text-sm text-[var(--text-muted)]">
          Menghitung kondisi langit…
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric icon={<Moon size={13} className="text-[var(--accent)]" />} label="Fase bulan">
              <div>{data.moon.phaseName}</div>
              <div className="mt-0.5 text-xs font-normal text-[var(--text-muted)]">{illum}% terang</div>
            </Metric>
            <Metric icon={<Sunrise size={13} className="text-amber-300" />} label="Matahari terbit">
              {fmtTime(data.sun.sunrise)}
            </Metric>
            <Metric icon={<Sunset size={13} className="text-orange-300" />} label="Matahari terbenam">
              {fmtTime(data.sun.sunset)}
            </Metric>
            <Metric icon={<Moon size={13} className="text-sky-300" />} label="Bulan terbit / terbenam">
              {fmtTime(data.moon.moonrise)} <span className="font-normal text-[var(--text-muted)]">/</span> {fmtTime(data.moon.moonset)}
            </Metric>
          </div>

          <p className="mt-4 border-t border-[var(--border-2)] pt-3 text-[11px] leading-5 text-[var(--text-muted)]">
            Perkiraan astronomi untuk lokasi terpilih. Cuaca dan kondisi atmosfer setempat dapat memengaruhi visibilitas.
          </p>

          {data.tonightEvents.length > 0 && (
            <div className="mt-4 border-t border-[var(--border-2)] pt-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">Malam ini</div>
              <ul className="space-y-1.5">
                {data.tonightEvents.map(e => (
                  <li key={e.id} className="text-[13px] leading-6 text-[var(--text-2)]">
                    <span className="mr-1.5 text-[var(--accent)]">●</span>
                    <span className="font-medium text-[var(--text)]">{e.title}</span>
                    <span className="text-[var(--text-muted)]"> — {e.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
