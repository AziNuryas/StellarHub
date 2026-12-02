'use client'

import { useEffect, useState } from 'react'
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
    <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#0b1020] to-[#09090b] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-indigo-300" />
          <h2 className="text-base font-bold text-white">Tonight&apos;s Sky</h2>
          <span className="text-[11px] text-zinc-500">Malam ini</span>
        </div>
        <button
          onClick={useMyLocation}
          className="flex items-center gap-1.5 text-[11px] text-zinc-300 hover:text-white border border-white/10 rounded-lg px-2 py-1"
          title="Gunakan lokasi perangkat"
        >
          {locating ? <Loader2 size={12} className="animate-spin" /> : <MapPin size={12} />}
          {location === DEFAULT_LOCATION ? 'Lokasi saya' : `${location.latitude.toFixed(1)}, ${location.longitude.toFixed(1)}`}
        </button>
      </div>

      {!data ? (
        <div className="text-zinc-500 text-sm">Menghitung langit…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1"><Moon size={12} /> Fase bulan</div>
              <div className="text-white text-sm font-semibold">{data.moon.phaseName}</div>
              <div className="text-zinc-400 text-[11px] mt-0.5">{illum}% terang</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1"><Sunrise size={12} /> Matahari terbit</div>
              <div className="text-white text-sm font-semibold">{fmtTime(data.sun.sunrise)}</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1"><Sunset size={12} /> Matahari terbenam</div>
              <div className="text-white text-sm font-semibold">{fmtTime(data.sun.sunset)}</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <div className="flex items-center gap-1.5 text-zinc-400 text-[11px] mb-1"><Moon size={12} /> Bulan terbit/terbenam</div>
              <div className="text-white text-sm font-semibold">{fmtTime(data.moon.moonrise)} / {fmtTime(data.moon.moonset)}</div>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 mt-3">
            Perkiraan lokal UTC; kondisi cuaca &amp; ketinggian lokasi memengaruhi visibilitas. Data dihitung offline (astronomy-engine).
          </p>

          {data.tonightEvents.length > 0 && (
            <div className="mt-4 border-t border-white/5 pt-3">
              <div className="text-[11px] uppercase tracking-wide text-zinc-500 mb-2">Malam ini</div>
              <ul className="space-y-1.5">
                {data.tonightEvents.map(e => (
                  <li key={e.id} className="text-sm text-zinc-200">
                    <span className="text-indigo-300">●</span> <span className="font-medium text-white">{e.title}</span>
                    <span className="text-zinc-400"> — {e.note}</span>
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
