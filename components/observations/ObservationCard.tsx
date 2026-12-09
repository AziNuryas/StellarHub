import Link from 'next/link'
import type { ObservationLog } from '@/lib/observations/types'

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

export function ObservationCard({ log }: { log: ObservationLog }) {
  return (
    <Link
      href={`/observations/${log.id}`}
      className="group flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-white/20 hover:bg-white/[0.05]"
    >
      {log.image_url ? (
        <img
          src={log.image_url}
          alt={log.object_name}
          className="h-20 w-20 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-xl">
          🔭
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold text-white">{log.object_name}</p>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] uppercase tracking-wide ${
              log.visibility === 'shared'
                ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                : 'border-white/10 bg-white/5 text-white/50'
            }`}
          >
            {log.visibility === 'shared' ? 'dibagikan' : 'private'}
          </span>
        </div>
        <p className="mt-1 text-xs text-white/50">{formatDate(log.observed_at)}</p>
        {log.location_name && <p className="mt-1 truncate text-xs text-white/40">📍 {log.location_name}</p>}
        {log.shared_notes && (
          <p className="mt-2 line-clamp-2 text-sm text-white/70">{log.shared_notes}</p>
        )}
      </div>
    </Link>
  )
}