'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/app/contexts/AuthContext'
import { createClient } from '@/lib/supabase/client'
import { ObservationCard } from '@/components/observations/ObservationCard'
import type { ObservationLog } from '@/lib/observations/types'

type Filter = 'all' | 'private' | 'shared'

export default function ObservationsPage() {
  const { user } = useAuth()
  const supabase = useMemo(() => createClient(), [])
  const [logs, setLogs] = useState<ObservationLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    if (!user?.id) return
    let active = true
    setLoading(true)

    supabase
      .from('observation_logs')
      .select('*')
      .order('observed_at', { ascending: false })
      .then(({ data, error }: { data: ObservationLog[] | null; error: { message: string } | null }) => {
        if (!active) return
        if (error) setError(error.message)
        else setLogs((data ?? []) as ObservationLog[])
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user?.id, supabase])

  const filtered = logs.filter((log) => {
    if (filter === 'private' && log.visibility !== 'private') return false
    if (filter === 'shared' && log.visibility !== 'shared') return false
    if (!query.trim()) return true
    const haystack = `${log.object_name} ${log.object_catalog_id ?? ''} ${log.location_name ?? ''}`.toLowerCase()
    return haystack.includes(query.trim().toLowerCase())
  })

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-white">Catatan Observasi</h1>
        <p className="mt-2 text-white/60">Silakan masuk untuk melihat dan mencatat observasi Anda.</p>
        <Link href="/login" className="mt-6 inline-block rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white">
          Masuk
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Catatan Observasi</h1>
          <p className="mt-1 text-sm text-white/50">
            Private default; bagikan ke feed hanya jika Anda memilih.
          </p>
        </div>
        <Link
          href="/observations/new"
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
        >
          + Observasi baru
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari objek, katalog, atau lokasi..."
          className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30 sm:max-w-xs"
        />
        <div className="flex gap-2">
          {(['all', 'private', 'shared'] as Filter[]).map((value) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`rounded-lg border px-3 py-2 text-sm capitalize transition ${
                filter === value
                  ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                  : 'border-white/10 text-white/50 hover:text-white'
              }`}
            >
              {value === 'all' ? 'semua' : value}
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="mt-8 text-sm text-white/50">Memuat...</p>}
      {error && <p className="mt-8 text-sm text-rose-400">Gagal memuat: {error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
          <p className="text-white/70">Belum ada catatan.</p>
          <Link href="/observations/new" className="mt-3 inline-block text-sm font-medium text-indigo-300">
            Tambahkan observasi pertama →
          </Link>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="mt-6 grid gap-3">
          {filtered.map((log) => (
            <ObservationCard key={log.id} log={log} />
          ))}
        </div>
      )}
    </main>
  )
}