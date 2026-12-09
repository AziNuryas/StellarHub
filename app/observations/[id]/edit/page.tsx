'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/app/contexts/AuthContext'
import { createClient } from '@/lib/supabase/client'
import { ObservationForm } from '@/components/observations/ObservationForm'
import type { ObservationPayload } from '@/components/observations/ObservationForm'
import type { ObservationLog } from '@/lib/observations/types'

export default function EditObservationPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [log, setLog] = useState<ObservationLog | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.id || !id) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    supabase
      .from('observation_logs')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }: { data: ObservationLog | null; error: { message: string } | null }) => {
        if (!active) return
        setLog(error || !data ? null : (data as ObservationLog))
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.id, id, supabase])

  const handleSubmit = async (payload: ObservationPayload) => {
    if (!user || !log) return
    const { error } = await supabase
      .from('observation_logs')
      .update({
        object_name: payload.object_name,
        object_catalog_id: payload.object_catalog_id || null,
        object_type: payload.object_type || null,
        observed_at: new Date(payload.observed_at).toISOString(),
        location_name: payload.location_name || null,
        latitude: payload.latitude,
        longitude: payload.longitude,
        share_exact_location: payload.share_exact_location,
        bortle_scale: payload.bortle_scale,
        seeing: payload.seeing || null,
        transparency: payload.transparency || null,
        private_notes: payload.private_notes || null,
        shared_notes: payload.shared_notes || null,
        equipment: payload.equipment || null,
        image_url: payload.image_url || null,
        visibility: log.visibility,
      })
      .eq('id', log.id)

    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Perubahan disimpan.')
    router.push(`/observations/${log.id}`)
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-white">Edit observasi</h1>
        <p className="mt-2 text-white/60">Silakan masuk terlebih dahulu.</p>
      </main>
    )
  }

  if (loading) return <main className="mx-auto max-w-3xl px-4 py-10 text-white/50">Memuat...</main>
  if (!log) return <main className="mx-auto max-w-3xl px-4 py-10 text-white/60">Observasi tidak ditemukan.</main>

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-6">
        <Link href={`/observations/${log.id}`} className="text-sm text-white/50 hover:text-white">
          ← Kembali ke detail
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-white">Edit observasi</h1>
      </div>
      <ObservationForm initial={log} onSubmit={handleSubmit} />
    </main>
  )
}