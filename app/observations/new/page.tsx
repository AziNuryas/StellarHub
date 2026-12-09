'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAuth } from '@/app/contexts/AuthContext'
import { createClient } from '@/lib/supabase/client'
import { ObservationForm } from '@/components/observations/ObservationForm'
import type { ObservationPayload } from '@/components/observations/ObservationForm'

export default function NewObservationPage() {
  const { user } = useAuth()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (payload: ObservationPayload) => {
    if (!user) return
    setSubmitting(true)
    try {
      const { data, error } = await supabase
        .from('observation_logs')
        .insert({
          user_id: user.id,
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
          visibility: 'private',
          post_id: null,
        })
        .select()
        .single()

      if (error) throw error
      toast.success('Observasi disimpan sebagai private.')
      router.push(`/observations/${data.id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menyimpan observasi.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-white">Observasi baru</h1>
        <p className="mt-2 text-white/60">Silakan masuk terlebih dahulu.</p>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-indigo-300">
          Masuk →
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-6">
        <Link href="/observations" className="text-sm text-white/50 hover:text-white">
          ← Kembali ke catatan
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-white">Observasi baru</h1>
        <p className="mt-1 text-sm text-white/50">
          Simpan sebagai private. Bagikan ke feed nanti lewat halaman detail.
        </p>
      </div>
      <ObservationForm onSubmit={handleSubmit} submitLabel="Simpan observasi (private)" />
      {submitting && <p className="mt-3 text-sm text-white/40">Menyimpan...</p>}
    </main>
  )
}