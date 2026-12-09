'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import type { ObservationFormValues, ObservationLog, ObservationVisibility } from '@/lib/observations/types'
import { validateObservationForm } from '@/lib/observations/form-validation.mjs'

export interface ObservationPayload {
  id?: string
  object_name: string
  object_catalog_id: string
  object_type: string
  observed_at: string
  location_name: string
  latitude: number | null
  longitude: number | null
  share_exact_location: boolean
  bortle_scale: number | null
  seeing: string
  transparency: string
  private_notes: string
  shared_notes: string
  equipment: string
  image_url: string
  visibility: ObservationVisibility
}

interface ObservationFormProps {
  initial?: ObservationLog | null
  onSubmit: (payload: ObservationPayload) => Promise<void>
  submitLabel?: string
}

function toDateTimeLocal(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function initialValues(initial: ObservationLog | null | undefined): ObservationFormValues {
  if (!initial) {
    return {
      object_name: '',
      object_catalog_id: '',
      object_type: '',
      observed_at: '',
      location_name: '',
      latitude: '',
      longitude: '',
      share_exact_location: false,
      bortle_scale: '',
      seeing: '',
      transparency: '',
      private_notes: '',
      shared_notes: '',
      equipment: '',
      image_url: '',
      visibility: 'private',
    }
  }

  return {
    object_name: initial.object_name,
    object_catalog_id: initial.object_catalog_id ?? '',
    object_type: initial.object_type ?? '',
    observed_at: toDateTimeLocal(initial.observed_at),
    location_name: initial.location_name ?? '',
    latitude: initial.latitude !== null ? String(initial.latitude) : '',
    longitude: initial.longitude !== null ? String(initial.longitude) : '',
    share_exact_location: initial.share_exact_location,
    bortle_scale: initial.bortle_scale !== null ? String(initial.bortle_scale) : '',
    seeing: initial.seeing ?? '',
    transparency: initial.transparency ?? '',
    private_notes: initial.private_notes ?? '',
    shared_notes: initial.shared_notes ?? '',
    equipment: initial.equipment ?? '',
    image_url: initial.image_url ?? '',
    visibility: initial.visibility,
  }
}

const inputClass =
  'w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-indigo-400 focus:outline-none'

const labelClass = 'mb-1 block text-xs font-medium uppercase tracking-wide text-white/50'

export function ObservationForm({ initial, onSubmit, submitLabel }: ObservationFormProps) {
  const [values, setValues] = useState<ObservationFormValues>(() => initialValues(initial))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const update = (field: keyof ObservationFormValues, value: string | boolean) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = validateObservationForm(values)
    setErrors({ ...result.errors })
    if (Object.keys(result.errors).length > 0) return

    setSubmitting(true)
    try {
      await onSubmit({
        ...result.values,
        id: initial?.id,
        latitude: result.values.latitude === '' ? null : Number(result.values.latitude),
        longitude: result.values.longitude === '' ? null : Number(result.values.longitude),
        bortle_scale: result.values.bortle_scale === '' ? null : Number(result.values.bortle_scale),
        visibility: result.values.visibility as ObservationVisibility,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold text-white">Objek & waktu</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="object_name">Nama objek *</label>
            <input
              id="object_name"
              className={inputClass}
              value={values.object_name}
              onChange={(event) => update('object_name', event.target.value)}
              placeholder="M42, Bulan, Saturnus..."
              required
            />
            {errors.object_name && <p className="mt-1 text-xs text-rose-400">{errors.object_name}</p>}
          </div>
          <div>
            <label className={labelClass} htmlFor="object_catalog_id">Katalog (opsional)</label>
            <input
              id="object_catalog_id"
              className={inputClass}
              value={values.object_catalog_id}
              onChange={(event) => update('object_catalog_id', event.target.value)}
              placeholder="M42, NGC 7000..."
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="observed_at">Tanggal & jam *</label>
            <input
              id="observed_at"
              type="datetime-local"
              className={inputClass}
              value={values.observed_at}
              onChange={(event) => update('observed_at', event.target.value)}
              required
            />
            {errors.observed_at && <p className="mt-1 text-xs text-rose-400">{errors.observed_at}</p>}
          </div>
          <div>
            <label className={labelClass} htmlFor="object_type">Jenis objek (opsional)</label>
            <input
              id="object_type"
              className={inputClass}
              value={values.object_type}
              onChange={(event) => update('object_type', event.target.value)}
              placeholder="Nebula, planet, gaduh..."
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold text-white">Lokasi & kondisi langit</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="location_name">Nama lokasi (opsional)</label>
            <input
              id="location_name"
              className={inputClass}
              value={values.location_name}
              onChange={(event) => update('location_name', event.target.value)}
              placeholder="Bandung, Jawa Barat"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="bortle_scale">Bortle scale (1-9)</label>
            <select
              id="bortle_scale"
              className={inputClass}
              value={values.bortle_scale}
              onChange={(event) => update('bortle_scale', event.target.value)}
            >
              <option value="">Tidak diisi</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
            {errors.bortle_scale && <p className="mt-1 text-xs text-rose-400">{errors.bortle_scale}</p>}
          </div>
          <div>
            <label className={labelClass} htmlFor="latitude">Lintang</label>
            <input
              id="latitude"
              className={inputClass}
              value={values.latitude}
              onChange={(event) => update('latitude', event.target.value)}
              placeholder="-6.9"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="longitude">Bujur</label>
            <input
              id="longitude"
              className={inputClass}
              value={values.longitude}
              onChange={(event) => update('longitude', event.target.value)}
              placeholder="107.6"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 text-sm text-white/70">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-white/20 bg-black/30 text-indigo-500"
            checked={values.share_exact_location}
            onChange={(event) => update('share_exact_location', event.target.checked)}
          />
          <span>
            Bagikan koordinat presisi saat dibagikan ke feed.
            <span className="mt-1 block text-xs text-white/40">
              Kosongkan jika hanya ingin label lokasi.
            </span>
          </span>
        </label>
        {errors.share_exact_location && <p className="text-xs text-rose-400">{errors.share_exact_location}</p>}
        {errors.coordinates && <p className="text-xs text-rose-400">{errors.coordinates}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="seeing">Keterjawab (seeing)</label>
            <input
              id="seeing"
              className={inputClass}
              value={values.seeing}
              onChange={(event) => update('seeing', event.target.value)}
              placeholder="excellent / good / poor"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="transparency">Transparansi</label>
            <input
              id="transparency"
              className={inputClass}
              value={values.transparency}
              onChange={(event) => update('transparency', event.target.value)}
              placeholder="good / average / poor"
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold text-white">Catatan</h2>
        <div>
          <label className={labelClass} htmlFor="shared_notes">Catatan untuk dibagikan</label>
          <textarea
            id="shared_notes"
            className={inputClass}
            rows={3}
            value={values.shared_notes}
            onChange={(event) => update('shared_notes', event.target.value)}
            placeholder="Yang aman ditampilkan publik..."
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="private_notes">Catatan pribadi</label>
          <textarea
            id="private_notes"
            className={inputClass}
            rows={3}
            value={values.private_notes}
            onChange={(event) => update('private_notes', event.target.value)}
            placeholder="Tidak pernah ditampilkan publik..."
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold text-white">Metadata</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="equipment">Alat (opsional)</label>
            <input
              id="equipment"
              className={inputClass}
              value={values.equipment}
              onChange={(event) => update('equipment', event.target.value)}
              placeholder="80mm refractor"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="image_url">URL gambar publik (opsional)</label>
            <input
              id="image_url"
              className={inputClass}
              value={values.image_url}
              onChange={(event) => update('image_url', event.target.value)}
              placeholder="https://..."
            />
            <p className="mt-1 text-xs text-white/40">
              URL gambar publik — v1 tidak mengunggah ke bucket storage.
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-60"
        >
          {submitting ? 'Menyimpan...' : submitLabel ?? (initial ? 'Simpan perubahan' : 'Simpan observasi')}
        </button>
        {initial?.visibility === 'shared' && (
          <span className="text-xs text-white/40">Log ini sedang dibagikan ke feed.</span>
        )}
      </div>
    </form>
  )
}