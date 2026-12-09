import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validatePasswordChange,
  changePasswordWithVerification,
} from './password-change.mjs'

const validInput = {
  email: 'tester@example.com',
  current: 'old-secret',
  newPassword: 'new-secret',
  confirm: 'new-secret',
}

const passwordUser = {
  id: 'user-1',
  email: 'tester@example.com',
  identities: [{ provider: 'email' }],
  app_metadata: { provider: 'email' },
}

function createFakeSupabase({
  user = passwordUser,
  getUserError = null,
  getUserThrows = null,
  signInError = null,
  updateError = null,
  signInThrows = null,
  updateThrows = null,
} = {}) {
  const calls = []
  return {
    calls,
    auth: {
      async getUser() {
        calls.push({ method: 'getUser' })
        if (getUserThrows) throw getUserThrows
        return {
          data: { user: getUserError ? null : user },
          error: getUserError,
        }
      },
      async signInWithPassword(credentials) {
        calls.push({ method: 'signInWithPassword', credentials })
        if (signInThrows) throw signInThrows
        return {
          data: signInError
            ? { user: null, session: null }
            : { user: { id: 'user-1', email: credentials.email }, session: { access_token: 'token' } },
          error: signInError,
        }
      },
      async updateUser(attributes) {
        calls.push({ method: 'updateUser', attributes })
        if (updateThrows) throw updateThrows
        return { data: { user: { id: 'user-1' } }, error: updateError }
      },
    },
  }
}

test('validation mirrors the existing form rules with Indonesian messages', () => {
  assert.equal(validatePasswordChange(validInput), null)
  assert.equal(
    validatePasswordChange({ ...validInput, current: '' }),
    'Semua field harus diisi',
  )
  assert.equal(
    validatePasswordChange({ ...validInput, newPassword: '', confirm: '' }),
    'Semua field harus diisi',
  )
  assert.equal(
    validatePasswordChange({ ...validInput, confirm: '' }),
    'Semua field harus diisi',
  )
  assert.equal(
    validatePasswordChange({ ...validInput, confirm: 'different' }),
    'Password baru tidak cocok',
  )
  assert.equal(
    validatePasswordChange({ ...validInput, newPassword: '12345', confirm: '12345' }),
    'Password minimal 6 karakter',
  )
})

test('invalid form data makes no auth calls', async () => {
  const invalidCases = [
    [{ ...validInput, current: '' }, 'Semua field harus diisi'],
    [{ ...validInput, newPassword: '' }, 'Semua field harus diisi'],
    [{ ...validInput, confirm: '' }, 'Semua field harus diisi'],
    [{ ...validInput, confirm: 'different' }, 'Password baru tidak cocok'],
    [{ ...validInput, newPassword: '12345', confirm: '12345' }, 'Password minimal 6 karakter'],
  ]

  for (const [input, expectedError] of invalidCases) {
    const supabase = createFakeSupabase()
    const result = await changePasswordWithVerification(supabase, input)

    assert.deepEqual(result, { ok: false, error: expectedError })
    assert.deepEqual(supabase.calls, [], 'validation must run before any auth call')
  }
})

test('a missing email makes no auth calls', async () => {
  const supabase = createFakeSupabase()
  const result = await changePasswordWithVerification(supabase, {
    ...validInput,
    email: '',
  })

  assert.deepEqual(result, { ok: false, error: 'Email pengguna tidak ditemukan' })
  assert.deepEqual(supabase.calls, [])
})

test('an OAuth-only Google account is reported without sign-in or update calls', async () => {
  const supabase = createFakeSupabase({
    user: {
      id: 'user-1',
      email: validInput.email,
      identities: [{ provider: 'google' }],
      app_metadata: { provider: 'google' },
    },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, {
    ok: false,
    error:
      'Akun ini masuk lewat Google dan belum punya password. Gunakan fitur "Lupa Password" untuk mengatur password.',
  })
  assert.deepEqual(supabase.calls, [{ method: 'getUser' }])
})

test('an OAuth-only GitHub account names GitHub in the message', async () => {
  const supabase = createFakeSupabase({
    user: {
      id: 'user-1',
      email: validInput.email,
      identities: [{ provider: 'github' }],
      app_metadata: { provider: 'github' },
    },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, {
    ok: false,
    error:
      'Akun ini masuk lewat GitHub dan belum punya password. Gunakan fitur "Lupa Password" untuk mengatur password.',
  })
  assert.deepEqual(supabase.calls, [{ method: 'getUser' }])
})

test('multiple OAuth providers are joined and unknown providers stay as-is', async () => {
  const supabase = createFakeSupabase({
    user: {
      id: 'user-1',
      email: validInput.email,
      identities: [{ provider: 'google' }, { provider: 'github' }, { provider: 'saml' }],
      app_metadata: { provider: 'google' },
    },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, {
    ok: false,
    error:
      'Akun ini masuk lewat Google / GitHub / saml dan belum punya password. Gunakan fitur "Lupa Password" untuk mengatur password.',
  })
  assert.deepEqual(supabase.calls, [{ method: 'getUser' }])
})

test('mixed email and OAuth identities are not misclassified', async () => {
  const supabase = createFakeSupabase({
    user: {
      id: 'user-1',
      email: validInput.email,
      identities: [{ provider: 'email' }, { provider: 'google' }],
      app_metadata: { provider: 'google' },
    },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: true, error: null })
  assert.deepEqual(supabase.calls, [
    { method: 'getUser' },
    {
      method: 'signInWithPassword',
      credentials: { email: validInput.email, password: validInput.current },
    },
    {
      method: 'updateUser',
      attributes: { password: validInput.newPassword },
    },
  ])
})

test('a getUser error falls back to normal verification', async () => {
  const supabase = createFakeSupabase({
    getUserError: { message: 'Failed to get user', status: 500 },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: true, error: null })
  assert.deepEqual(
    supabase.calls.map((call) => call.method),
    ['getUser', 'signInWithPassword', 'updateUser'],
  )
})

test('a thrown getUser error falls back to normal verification', async () => {
  const supabase = createFakeSupabase({
    getUserThrows: new Error('Failed to fetch'),
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: true, error: null })
  assert.deepEqual(
    supabase.calls.map((call) => call.method),
    ['getUser', 'signInWithPassword', 'updateUser'],
  )
})

test('missing identities falls back to app_metadata.provider for OAuth detection', async () => {
  const supabase = createFakeSupabase({
    user: {
      id: 'user-1',
      email: validInput.email,
      app_metadata: { provider: 'google' },
    },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, {
    ok: false,
    error:
      'Akun ini masuk lewat Google dan belum punya password. Gunakan fitur "Lupa Password" untuk mengatur password.',
  })
  assert.deepEqual(supabase.calls, [{ method: 'getUser' }])
})

test('a wrong current password is rejected and never calls updateUser', async () => {
  for (const signInError of [
    { message: 'Invalid login credentials', status: 400, code: 'invalid_credentials' },
    { message: 'Invalid login credentials', status: 400 },
    { message: 'Invalid login credentials', code: 'invalid_credentials' },
  ]) {
    const supabase = createFakeSupabase({ signInError })
    const result = await changePasswordWithVerification(supabase, validInput)

    assert.deepEqual(result, { ok: false, error: 'Password saat ini salah' })
    assert.deepEqual(supabase.calls, [
      { method: 'getUser' },
      {
        method: 'signInWithPassword',
        credentials: { email: validInput.email, password: validInput.current },
      },
    ])
    assert.ok(
      !supabase.calls.some((call) => call.method === 'updateUser'),
      'updateUser must not run when verification fails',
    )
  }
})

test('other verification failures map to a generic message and block updateUser', async () => {
  const supabase = createFakeSupabase({
    signInError: {
      message: 'Request rate limit reached',
      status: 429,
      code: 'over_request_rate_limit',
    },
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: false, error: 'Gagal memverifikasi password saat ini' })
  assert.notEqual(result.error, 'Password saat ini salah')
  assert.deepEqual(
    supabase.calls.map((call) => call.method),
    ['getUser', 'signInWithPassword'],
  )
})

test('a thrown verification error is reported as generic and blocks updateUser', async () => {
  const supabase = createFakeSupabase({ signInThrows: new Error('Failed to fetch') })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: false, error: 'Gagal memverifikasi password saat ini' })
  assert.deepEqual(
    supabase.calls.map((call) => call.method),
    ['getUser', 'signInWithPassword'],
  )
})

test('a correct current password verifies first, then updates to the new password', async () => {
  const supabase = createFakeSupabase()
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: true, error: null })
  assert.deepEqual(supabase.calls, [
    { method: 'getUser' },
    {
      method: 'signInWithPassword',
      credentials: { email: validInput.email, password: validInput.current },
    },
    {
      method: 'updateUser',
      attributes: { password: validInput.newPassword },
    },
  ])
})

test('update failures propagate the Supabase message', async () => {
  const updateError = {
    message: 'New password should be different from the old password.',
    status: 422,
    code: 'same_password',
  }
  const supabase = createFakeSupabase({ updateError })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: false, error: updateError.message })
  assert.deepEqual(
    supabase.calls.map((call) => call.method),
    ['getUser', 'signInWithPassword', 'updateUser'],
  )
})

test('a thrown update error propagates its message', async () => {
  const supabase = createFakeSupabase({
    updateThrows: new Error('Failed to update password'),
  })
  const result = await changePasswordWithVerification(supabase, validInput)

  assert.deepEqual(result, { ok: false, error: 'Failed to update password' })
  assert.deepEqual(
    supabase.calls.map((call) => call.method),
    ['getUser', 'signInWithPassword', 'updateUser'],
  )
})
