/**
 * Kalender hujan meteor kurasi (data statis, tidak butuh API eksternal).
 * ZHR = Zenithal Hourly Rate (perkiraan meteor per jam saat puncak, kondisi ideal).
 */

export interface MeteorShower {
  id: string
  name: string
  /** Radiant constellation (Indonesian name). */
  radiant: string
  /** Peak month (1-12). */
  peakMonth: number
  /** Peak day of month. */
  peakDay: number
  /** Approximate zenithal hourly rate. */
  zhr: number
  /** Parent body / origin note. */
  note: string
}

export const METEOR_SHOWERS: MeteorShower[] = [
  { id: 'quadrantids', name: 'Quadrantids', radiant: 'Boötes', peakMonth: 1, peakDay: 3, zhr: 110, note: 'Jendela pendek; aktif 1–5 Januari.' },
  { id: 'lyrids', name: 'Lyrids', radiant: 'Lira', peakMonth: 4, peakDay: 22, zhr: 18, note: 'Sisa komet C/1861 G1 Thatcher.' },
  { id: 'eta-aquariids', name: 'Eta Aquariids', radiant: 'Aquarius', peakMonth: 5, peakDay: 6, zhr: 50, note: 'Serpihan Komet Halley.' },
  { id: 'southern-delta-aquariids', name: 'Southern Delta Aquariids', radiant: 'Aquarius', peakMonth: 7, peakDay: 30, zhr: 25, note: 'Lebih baik dilihat dari belahan selatan.' },
  { id: 'perseids', name: 'Perseids', radiant: 'Perseus', peakMonth: 8, peakDay: 12, zhr: 100, note: 'Favorit musim panas; sisa komet 109P/Swift–Tuttle.' },
  { id: 'orionids', name: 'Orionids', radiant: 'Orion', peakMonth: 10, peakDay: 21, zhr: 20, note: 'Serpihan Komet Halley.' },
  { id: 'leonids', name: 'Leonids', radiant: 'Leo', peakMonth: 11, peakDay: 17, zhr: 15, note: 'Sisa komet 55P/Tempel–Tuttle; sesekali badai.' },
  { id: 'geminids', name: 'Geminids', radiant: 'Gemini', peakMonth: 12, peakDay: 14, zhr: 150, note: 'Sering paling kaya; sisa asteroid 3200 Phaethon.' },
  { id: 'ursids', name: 'Ursids', radiant: 'Ursa Minor', peakMonth: 12, peakDay: 22, zhr: 10, note: 'Aktif 17–26 Desember.' },
]

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Next occurrence of a shower peak at/after `from` (UTC start-of-day match),
 * scanning up to `horizonDays`. Returns null if none within horizon.
 */
export function nextPeak(shower: MeteorShower, from: Date, horizonDays = 400): Date | null {
  const start = startOfDayUTC(from)
  for (let i = 0; i <= horizonDays; i++) {
    const d = new Date(start.getTime() + i * DAY_MS)
    if (d.getUTCMonth() + 1 === shower.peakMonth && d.getUTCDate() === shower.peakDay) {
      return d
    }
  }
  return null
}

function startOfDayUTC(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/** Whether `d` (UTC) is the peak day of `shower`. */
export function isPeakDay(shower: MeteorShower, d: Date): boolean {
  return d.getUTCMonth() + 1 === shower.peakMonth && d.getUTCDate() === shower.peakDay
}
