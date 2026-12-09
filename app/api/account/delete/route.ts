import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import {
  deleteAuthUser,
  isValidDeleteConfirmation,
} from '@/lib/account/delete-account.mjs'

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Sesi tidak valid. Silakan masuk kembali.' },
      { status: 401 },
    )
  }

  let payload: { confirmation?: unknown } | null = null
  try {
    payload = await request.json()
  } catch {
    payload = null
  }

  if (!isValidDeleteConfirmation(payload?.confirmation)) {
    return NextResponse.json(
      { error: 'Teks konfirmasi tidak sesuai' },
      { status: 400 },
    )
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Konfigurasi hapus akun tidak lengkap: NEXT_PUBLIC_SUPABASE_URL dan/atau SUPABASE_SERVICE_ROLE_KEY tidak diset',
    )
    return NextResponse.json(
      { error: 'Fitur hapus akun belum dikonfigurasi di server' },
      { status: 503 },
    )
  }

  const admin = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  })

  const result = await deleteAuthUser(admin, user.id)

  if (!result.ok) {
    console.error('Gagal menghapus auth user:', result.error)
    return NextResponse.json(
      { error: 'Gagal menghapus akun. Silakan coba lagi.' },
      { status: 500 },
    )
  }

  return NextResponse.json({ ok: true })
}
