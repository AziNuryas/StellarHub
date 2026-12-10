'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/app/contexts/AuthContext'
import { createClient } from '@/lib/supabase/client'
import { shareObservation, unshareObservation } from '@/lib/observations/sharing.mjs'
import type { ObservationLog, SharedObservationLog } from '@/lib/observations/types'

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

function formatCoordinate(value: number | null, axis: string): string {
  return value === null ? '—' : `${value.toFixed(6)}° ${axis}`
}

function DetailRows({ log }: { log: SharedObservationLog }) {
  return (
    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Lokasi</dt>
        <dd className="text-right text-white/80">{log.location_name || '—'}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Jenis objek</dt>
        <dd className="text-right text-white/80">{log.object_type || '—'}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Bortle</dt>
        <dd className="text-right text-white/80">{log.bortle_scale ?? '—'}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Seeing</dt>
        <dd className="text-right text-white/80">{log.seeing || '—'}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Transparansi</dt>
        <dd className="text-right text-white/80">{log.transparency || '—'}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Alat</dt>
        <dd className="text-right text-white/80">{log.equipment || '—'}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-white/50">Koordinat</dt>
        <dd className="text-right text-white/80">
          {log.latitude !== null && log.longitude !== null
            ? `${formatCoordinate(log.latitude, 'S')}, ${formatCoordinate(log.longitude, 'E')}`
            : '—'}
        </dd>
      </div>
    </dl>
  )
}

export default function ObservationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [log, setLog] = useState<ObservationLog | null>(null)
  const [sharedLog, setSharedLog] = useState<SharedObservationLog | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<null | 'share' | 'unshare' | 'delete'>(null)
  const requestRef = useRef(0)

  const load = useCallback(async () => {
    if (!id) return
    const token = ++requestRef.current
    setLoading(true)

    // Owners see their full (private) record straight from the table.
    if (user?.id) {
      const { data } = await supabase
        .from('observation_logs')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      if (token !== requestRef.current) return
      if (data) {
        setLog(data as ObservationLog)
        setSharedLog(null)
        setLoading(false)
        return
      }
    }

    // Everyone else gets the sanitized shared view (anon-friendly, RLS-safe).
    setLog(null)
    const { data: sharedData } = await supabase
      .from('shared_observation_logs')
      .select('*')
      .eq('id', id)
      .maybeSingle()
    if (token !== requestRef.current) return
    setSharedLog((sharedData as SharedObservationLog | null) ?? null)
    setLoading(false)
  }, [id, user?.id, supabase])

  useEffect(() => {
    if (authLoading) return
    void load()
  }, [authLoading, load])

  const handleShare = async () => {
    if (!user || !log) return
    setBusy('share')
    const result = await shareObservation({ supabase, observation: log, userId: user.id })
    setBusy(null)
    if ('error' in result && result.error) {
      toast.error(result.error)
      return
    }
    toast.success('Dibagikan ke feed.')
    void load()
  }

  const handleUnshare = async () => {
    if (!user || !log) return
    setBusy('unshare')
    const result = await unshareObservation({ supabase, observation: log, userId: user.id })
    setBusy(null)
    if ('error' in result && result.error) {
      toast.error(result.error)
      return
    }
    toast.success('Catatan ditarik kembali dari feed.')
    void load()
  }

  const handleDelete = async () => {
    if (!user || !log) return
    if (!window.confirm('Hapus catatan observasi ini? Postingan feed yang terhubung juga akan dihapus.')) return
    setBusy('delete')
    const { error } = await supabase.from('observation_logs').delete().eq('id', log.id)
    setBusy(null)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Observasi dihapus.')
    router.push('/observations')
  }

  if (authLoading || loading) {
    return <main className="mx-auto max-w-3xl px-4 py-10 text-white/50">Memuat...</main>
  }

  // Non-owner view: only the sanitized shared fields are available.
  if (!log && sharedLog) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Link href="/feed" className="text-sm text-white/50 hover:text-white">
          ← Kembali ke feed
        </Link>

        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-white">{sharedLog.object_name}</h1>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[11px] uppercase tracking-wide text-emerald-300">
              dibagikan
            </span>
          </div>
          <p className="mt-1 text-sm text-white/50">
            {formatDate(sharedLog.observed_at)}
            {sharedLog.object_catalog_id ? ` · ${sharedLog.object_catalog_id}` : ''}
          </p>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-[240px_1fr]">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            {sharedLog.image_url ? (
              <img src={sharedLog.image_url} alt={sharedLog.object_name} className="h-48 w-full object-cover" />
            ) : (
              <div className="flex h-48 items-center justify-center text-3xl">🔭</div>
            )}
          </div>

          <div className="space-y-4">
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-sm font-semibold text-white">Detail</h2>
              <DetailRows log={sharedLog} />
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-sm font-semibold text-white">Catatan publik</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-white/80">
                {sharedLog.shared_notes || 'Belum ada catatan publik.'}
              </p>
            </section>
          </div>
        </div>
      </main>
    )
  }

  if (!log) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-white/70">Observasi tidak ditemukan atau belum dibagikan.</p>
        {!user && (
          <Link href="/login" className="mt-4 inline-block text-sm font-medium text-indigo-300">
            Masuk untuk melihat catatan Anda →
          </Link>
        )}
        {user && (
          <Link href="/observations" className="mt-4 inline-block text-sm font-medium text-indigo-300">
            Kembali ke catatan →
          </Link>
        )}
      </main>
    )
  }

  const shared = log.visibility === 'shared'

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/observations" className="text-sm text-white/50 hover:text-white">
        ← Kembali ke catatan
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-white">{log.object_name}</h1>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] uppercase tracking-wide ${
                shared
                  ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                  : 'border-white/10 bg-white/5 text-white/50'
              }`}
            >
              {shared ? 'dibagikan' : 'private'}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/50">
            {formatDate(log.observed_at)}
            {log.object_catalog_id ? ` · ${log.object_catalog_id}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/observations/${log.id}/edit`}
            className="rounded-lg border border-white/10 px-3 py-2 text-sm text-white/70 transition hover:border-white/20 hover:text-white"
          >
            Edit
          </Link>
          {shared ? (
            <button
              onClick={handleUnshare}
              disabled={busy === 'unshare'}
              className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-60"
            >
              {busy === 'unshare' ? 'Memproses...' : 'Batalkan pembagian'}
            </button>
          ) : (
            <button
              onClick={handleShare}
              disabled={busy === 'share'}
              className="rounded-lg bg-indigo-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-60"
            >
              {busy === 'share' ? 'Memproses...' : 'Bagikan ke feed'}
            </button>
          )}
          <button
            onClick={handleDelete}
            disabled={busy === 'delete'}
            className="rounded-lg border border-rose-400/30 px-3 py-2 text-sm text-rose-300 transition hover:bg-rose-400/10 disabled:opacity-60"
          >
            {busy === 'delete' ? 'Menghapus...' : 'Hapus'}
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-[240px_1fr]">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
          {log.image_url ? (
            <img src={log.image_url} alt={log.object_name} className="h-48 w-full object-cover" />
          ) : (
            <div className="flex h-48 items-center justify-center text-3xl">🔭</div>
          )}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="text-sm font-semibold text-white">Detail</h2>
            <DetailRows log={log} />
            {!log.share_exact_location && (
              <p className="mt-3 text-xs text-amber-300/80">
                Koordinat presisi tidak dipublikasikan saat dibagikan.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="text-sm font-semibold text-white">Catatan publik</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-white/80">
              {log.shared_notes || 'Belum ada catatan publik.'}
            </p>
          </section>

          <section className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.06] p-5">
            <h2 className="text-sm font-semibold text-rose-200">Catatan pribadi</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-white/80">
              {log.private_notes || 'Belum ada catatan pribadi.'}
            </p>
            <p className="mt-2 text-xs text-white/40">Hanya Anda yang dapat melihat bagian ini.</p>
          </section>
        </div>
      </div>
    </main>
  )
}
