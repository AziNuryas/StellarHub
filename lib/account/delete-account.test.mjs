import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  DELETE_CONFIRMATION,
  isValidDeleteConfirmation,
  deleteAuthUser,
} from './delete-account.mjs'

function createFakeAdmin({ error = null, throws = null } = {}) {
  const calls = []
  return {
    calls,
    auth: {
      admin: {
        async deleteUser(userId) {
          calls.push(userId)
          if (throws) throw throws
          return { data: { user: { id: userId } }, error }
        },
      },
    },
  }
}

async function readSource(relativePath) {
  const url = new URL(relativePath, import.meta.url)
  try {
    return await readFile(url, 'utf8')
  } catch {
    assert.fail(`Source file not found: ${relativePath}`)
  }
}

test('confirmation accepts only the exact phrase', () => {
  assert.equal(DELETE_CONFIRMATION, 'HAPUS AKUN SAYA')
  assert.equal(isValidDeleteConfirmation(DELETE_CONFIRMATION), true)

  const rejected = [
    '',
    'hapus akun saya',
    'Hapus Akun Saya',
    'HAPUS AKUN SAYA ',
    ' HAPUS AKUN SAYA',
    'HAPUS\u00a0AKUN SAYA',
    'HAPUS AKUN SAYA\n',
    'HAPUS  AKUN SAYA',
    'HAPUS AKUN',
    null,
    undefined,
  ]

  for (const value of rejected) {
    assert.equal(
      isValidDeleteConfirmation(value),
      false,
      `expected confirmation to reject: ${JSON.stringify(value)}`,
    )
  }
})

test('deleteAuthUser deletes the given user through the admin API', async () => {
  const admin = createFakeAdmin()
  const result = await deleteAuthUser(admin, 'user-1')

  assert.deepEqual(result, { ok: true, error: null })
  assert.deepEqual(admin.calls, ['user-1'])
})

test('an admin error is propagated with its message', async () => {
  const admin = createFakeAdmin({
    error: { message: 'User not found', status: 404 },
  })
  const result = await deleteAuthUser(admin, 'user-1')

  assert.deepEqual(result, { ok: false, error: 'User not found' })
  assert.deepEqual(admin.calls, ['user-1'])
})

test('an admin error without a message uses the generic fallback', async () => {
  const admin = createFakeAdmin({ error: {} })
  const result = await deleteAuthUser(admin, 'user-1')

  assert.deepEqual(result, { ok: false, error: 'Gagal menghapus akun' })
  assert.deepEqual(admin.calls, ['user-1'])
})

test('a thrown admin error is propagated with its message', async () => {
  const admin = createFakeAdmin({ throws: new Error('Failed to fetch') })
  const result = await deleteAuthUser(admin, 'user-1')

  assert.deepEqual(result, { ok: false, error: 'Failed to fetch' })
  assert.deepEqual(admin.calls, ['user-1'])
})

test('a thrown admin error without a message uses the generic fallback', async () => {
  const admin = createFakeAdmin({ throws: 'network down' })
  const result = await deleteAuthUser(admin, 'user-1')

  assert.deepEqual(result, { ok: false, error: 'Gagal menghapus akun' })
  assert.deepEqual(admin.calls, ['user-1'])
})

test('a missing userId is rejected without calling the admin API', async () => {
  for (const userId of [undefined, null, '']) {
    const admin = createFakeAdmin()
    const result = await deleteAuthUser(admin, userId)

    assert.deepEqual(result, { ok: false, error: 'Sesi tidak valid' })
    assert.deepEqual(admin.calls, [], 'admin API must not be called without a userId')
  }
})

test('settings page uses the API route and the shared confirmation constant', async () => {
  const source = await readSource('../../app/settings/page.tsx')

  assert.match(
    source,
    /import\s*\{\s*DELETE_CONFIRMATION\s*\}\s*from\s*['"]@\/lib\/account\/delete-account\.mjs['"]/,
  )
  assert.match(source, /fetch\(\s*['"]\/api\/account\/delete['"]/)
  assert.doesNotMatch(source, /rpc\(\s*['"]delete_user_account['"]\s*\)/)
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY/)
  assert.doesNotMatch(
    source,
    /['"]HAPUS AKUN SAYA['"]/,
    'the confirmation literal must come from the shared constant',
  )
  assert.ok(
    (source.match(/DELETE_CONFIRMATION/g) || []).length >= 4,
    'confirmation constant should drive the comparison, instruction, placeholder, and disabled state',
  )
  assert.match(source, /signOut\(\s*\{\s*scope:\s*['"]local['"]\s*\}\s*\)/)
})

test('the API route authenticates with cookies and delegates to the admin helper', async () => {
  const source = await readSource('../../app/api/account/delete/route.ts')

  assert.match(
    source,
    /import\s*\{\s*createClient\s*\}\s*from\s*['"]@\/lib\/supabase\/server['"]/,
  )
  assert.match(source, /from\s*['"]@supabase\/supabase-js['"]/)
  assert.match(source, /supabase\.auth\.getUser\(\)/)
  assert.match(source, /deleteAuthUser\(/)
  assert.match(source, /process\.env\.SUPABASE_SERVICE_ROLE_KEY/)
  assert.doesNotMatch(source, /NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY/)

  assert.match(source, /export\s+async\s+function\s+POST/)
  assert.doesNotMatch(source, /export\s+async\s+function\s+GET/)
})

test('the API route exposes client-safe status codes and messages', async () => {
  const source = await readSource('../../app/api/account/delete/route.ts')

  const responses = [
    [401, 'Sesi tidak valid. Silakan masuk kembali.'],
    [400, 'Teks konfirmasi tidak sesuai'],
    [503, 'Fitur hapus akun belum dikonfigurasi di server'],
    [500, 'Gagal menghapus akun. Silakan coba lagi.'],
  ]

  for (const [status, message] of responses) {
    assert.match(source, new RegExp(`status:\\s*${status}`), `missing HTTP ${status}`)
    assert.ok(source.includes(message), `missing client-safe message: ${message}`)
  }
})
