/**
 * Tonight's Sky / Sky Events — dihitung dengan `astronomy-engine`
 * (gratis, offline, tanpa API key, akurat sub-arcminute untuk penggunaan amatir).
 */
import * as Astronomy from 'astronomy-engine'
import { METEOR_SHOWERS, nextPeak, isPeakDay, type MeteorShower } from './meteor-showers'

export type SkyEventKind = 'moon-phase' | 'meteor-shower' | 'solar-eclipse' | 'lunar-eclipse' | 'opposition'

export interface SkyEvent {
  id: string
  kind: SkyEventKind
  title: string
  /** ISO 8601 UTC. */
  date: string
  /** Short human note in Indonesian. */
  note: string
}

export interface ObserverLocation {
  latitude: number
  longitude: number
  /** Meters above sea level. */
  elevation?: number
}

/** Default: pusat Indonesia (kabupaten Seruyan, Kalimantan Tengah ~ -1.5, 113.5). */
export const DEFAULT_LOCATION: ObserverLocation = { latitude: -1.5, longitude: 113.5, elevation: 0 }

export type MoonPhaseName =
  | 'Bulan Baru'
  | 'Bulan Sabit Awal'
  | 'Bulan Separuh Awal'
  | 'Bulan Cembung Awal'
  | 'Bulan Purnama'
  | 'Bulan Cembung Akhir'
  | 'Bulan Separuh Akhir'
  | 'Bulan Sabit Akhir'

/** Map moon phase angle (degrees 0..360) to an Indonesian phase name. 0=new, 90=first quarter, 180=full, 270=third quarter. */
export function moonPhaseName(phaseAngleDeg: number): MoonPhaseName {
  const a = ((phaseAngleDeg % 360) + 360) % 360
  if (a < 22.5 || a >= 337.5) return 'Bulan Baru'
  if (a < 67.5) return 'Bulan Sabit Awal'
  if (a < 112.5) return 'Bulan Separuh Awal'
  if (a < 157.5) return 'Bulan Cembung Awal'
  if (a < 202.5) return 'Bulan Purnama'
  if (a < 247.5) return 'Bulan Cembung Akhir'
  if (a < 292.5) return 'Bulan Separuh Akhir'
  return 'Bulan Sabit Akhir'
}

export interface TonightSky {
  /** Local reference date (UTC ISO). */
  date: string
  location: ObserverLocation
  moon: {
    phaseAngleDeg: number
    phaseName: MoonPhaseName
    /** Fraction 0..1 illuminated. */
    illumination: number
    /** Percent 0..100. */
    illuminationPercent: number
    moonrise: string | null
    moonset: string | null
  }
  sun: {
    sunrise: string | null
    sunset: string | null
  }
  /** Events happening tonight (local-night window ~18:00→06:00 UTC-agnostic simple filter). */
  tonightEvents: SkyEvent[]
  /** Meteor showers whose peak is tonight. */
  activeMeteorShowers: MeteorShower[]
}

function toObserver(loc: ObserverLocation): Astronomy.Observer {
  return new Astronomy.Observer(loc.latitude, loc.longitude, loc.elevation ?? 0)
}

function safeRiseSet(body: Astronomy.Body, obs: Astronomy.Observer, dir: 1 | -1, start: Date): string | null {
  try {
    const t = Astronomy.SearchRiseSet(body, obs, dir, start, 2)
    return t ? t.date.toISOString() : null
  } catch {
    return null
  }
}

const OUTER_PLANETS: { body: Astronomy.Body; name: string }[] = [
  { body: Astronomy.Body.Mars, name: 'Mars' },
  { body: Astronomy.Body.Jupiter, name: 'Jupiter' },
  { body: Astronomy.Body.Saturn, name: 'Saturnus' },
  { body: Astronomy.Body.Uranus, name: 'Uranus' },
  { body: Astronomy.Body.Neptune, name: 'Neptunus' },
]

/** Compute "Tonight's Sky" for `date` at `location`. */
export function computeTonight(date: Date, location: ObserverLocation = DEFAULT_LOCATION): TonightSky {
  const obs = toObserver(location)
  const start = startOfDayUTC(date)

  const phaseAngleDeg = Astronomy.MoonPhase(date)
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, date)
  const illumination = clamp01(illum.phase_fraction)

  const moonrise = safeRiseSet(Astronomy.Body.Moon, obs, 1, start)
  const moonset = safeRiseSet(Astronomy.Body.Moon, obs, -1, start)
  const sunrise = safeRiseSet(Astronomy.Body.Sun, obs, 1, start)
  const sunset = safeRiseSet(Astronomy.Body.Sun, obs, -1, start)

  const activeMeteorShowers = METEOR_SHOWERS.filter(s => isPeakDay(s, start))
  const events: SkyEvent[] = activeMeteorShowers.map(s => ({
    id: `meteor-${s.id}`,
    kind: 'meteor-shower',
    title: `Puncak ${s.name}`,
    date: start.toISOString(),
    note: `Radiant di ${s.radiant}; ZHR ~${s.zhr}/jam. ${s.note}`,
  }))

  // Moon phase events tonight: full / new today.
  if (phaseAngleDeg >= 175 && phaseAngleDeg <= 185) {
    events.push({ id: 'full-moon', kind: 'moon-phase', title: 'Bulan Purnama', date: start.toISOString(), note: 'Malam paling terang; baik untuk observasi langit dalam tapi kurang untuk meteor.' })
  } else if (phaseAngleDeg <= 5 || phaseAngleDeg >= 355) {
    events.push({ id: 'new-moon', kind: 'moon-phase', title: 'Bulan Baru', date: start.toISOString(), note: 'Langit paling gelap; sangat baik untuk meteor & objek samar.' })
  }

  return {
    date: start.toISOString(),
    location,
    moon: {
      phaseAngleDeg: round1(phaseAngleDeg),
      phaseName: moonPhaseName(phaseAngleDeg),
      illumination,
      illuminationPercent: Math.round(illumination * 100),
      moonrise,
      moonset,
    },
    sun: { sunrise, sunset },
    tonightEvents: events,
    activeMeteorShowers,
  }
}

/** Upcoming events over `horizonDays`, sorted by date. */
export function computeUpcomingEvents(from: Date, horizonDays = 120, location: ObserverLocation = DEFAULT_LOCATION): SkyEvent[] {
  const events: SkyEvent[] = []
  const start = startOfDayUTC(from)
  const end = new Date(start.getTime() + horizonDays * DAY_MS)

  // Meteor shower peaks.
  for (const s of METEOR_SHOWERS) {
    const peak = nextPeak(s, start, horizonDays + 31)
    if (peak && peak <= end) {
      events.push({
        id: `meteor-${s.id}-${peak.toISOString().slice(0, 10)}`,
        kind: 'meteor-shower',
        title: `Puncak ${s.name}`,
        date: peak.toISOString(),
        note: `Radiant di ${s.radiant}; ZHR ~${s.zhr}/jam. ${s.note}`,
      })
    }
  }

  // Lunar eclipses.
  try {
    let le = Astronomy.SearchLunarEclipse(start)
    while (le.peak.date <= end) {
      events.push({ id: `lunar-eclipse-${le.peak.date.toISOString()}`, kind: 'lunar-eclipse', title: `Gerhana Bulan ${eclipseKindLabel(le.kind)}`, date: le.peak.date.toISOString(), note: `Obscuration ~${Math.round((le.obscuration ?? 0) * 100)}%.` })
      le = Astronomy.NextLunarEclipse(le.peak)
    }
  } catch { /* ignore */ }

  // Solar eclipses (global).
  try {
    let se = Astronomy.SearchGlobalSolarEclipse(start)
    while (se.peak.date <= end) {
      events.push({ id: `solar-eclipse-${se.peak.date.toISOString()}`, kind: 'solar-eclipse', title: `Gerhana Matahari ${eclipseKindLabel(se.kind)}`, date: se.peak.date.toISOString(), note: 'Visibilitas tergantung lokasi; verifikasi lokal.' })
      se = Astronomy.NextGlobalSolarEclipse(se.peak)
    }
  } catch { /* ignore */ }

  // Oppositions for outer planets (targetRelLon=0 per astronomy-engine docs).
  for (const p of OUTER_PLANETS) {
    try {
      const t = Astronomy.SearchRelativeLongitude(p.body, 0, start)
      if (t.date <= end) {
        events.push({ id: `opposition-${p.name}-${t.date.toISOString().slice(0, 10)}`, kind: 'opposition', title: `Opposisi ${p.name}`, date: t.date.toISOString(), note: `${p.name} berlawanan arah Matahari; paling terang & tinggi.` })
      }
    } catch { /* ignore */ }
  }

  // Moon quarters (full/new).
  try {
    let mq = Astronomy.SearchMoonQuarter(start)
    while (mq.time.date <= end) {
      if (mq.quarter === 0 || mq.quarter === 2) {
        const isFull = mq.quarter === 2
        events.push({ id: `moon-${mq.quarter}-${mq.time.date.toISOString()}`, kind: 'moon-phase', title: isFull ? 'Bulan Purnama' : 'Bulan Baru', date: mq.time.date.toISOString(), note: isFull ? 'Bulan paling terang.' : 'Langit paling gelap.' })
      }
      mq = Astronomy.NextMoonQuarter(mq)
    }
  } catch { /* ignore */ }

  events.sort((a, b) => +new Date(a.date) - +new Date(b.date))
  return events
}

function eclipseKindLabel(kind: Astronomy.EclipseKind): string {
  switch (kind) {
    case Astronomy.EclipseKind.Total: return 'Total'
    case Astronomy.EclipseKind.Annular: return 'Cincin'
    case Astronomy.EclipseKind.Partial: return 'Sebagian'
    case Astronomy.EclipseKind.Penumbral: return 'Penumbra'
    default: return ''
  }
}

const DAY_MS = 24 * 60 * 60 * 1000
function startOfDayUTC(d: Date): Date { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())) }
function clamp01(n: number): number { return Math.max(0, Math.min(1, n)) }
function round1(n: number): number { return Math.round(n * 10) / 10 }
