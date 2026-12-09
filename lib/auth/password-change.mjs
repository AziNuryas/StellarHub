const INVALID_CREDENTIALS_MESSAGE = 'Password saat ini salah'
const VERIFICATION_FAILED_MESSAGE = 'Gagal memverifikasi password saat ini'
const UPDATE_FAILED_MESSAGE = 'Gagal mengubah password'

const PROVIDER_LABELS = {
  google: 'Google',
  github: 'GitHub',
}

/**
 * @typedef {{ ok: true, error: null } | { ok: false, error: string }} PasswordChangeResult
 */

/**
 * @param {{ current?: string, newPassword?: string, confirm?: string }} form
 * @returns {string | null}
 */
export function validatePasswordChange({ current, newPassword, confirm }) {
  if (!current || !newPassword || !confirm) return 'Semua field harus diisi'
  if (newPassword !== confirm) return 'Password baru tidak cocok'
  if (newPassword.length < 6) return 'Password minimal 6 karakter'
  return null
}

/**
 * @param {{ status?: number, code?: string } | null | undefined} error
 * @returns {boolean}
 */
function isInvalidCredentials(error) {
  return error?.status === 400 || error?.code === 'invalid_credentials'
}

/**
 * @param {string} provider
 * @returns {string}
 */
function formatProvider(provider) {
  return Object.hasOwn(PROVIDER_LABELS, provider) ? PROVIDER_LABELS[provider] : provider
}

/**
 * Return the OAuth providers when the account has no email/password identity,
 * or null when the account may have a password (or the data is inconclusive).
 *
 * @param {any} user
 * @returns {string[] | null}
 */
function getOAuthOnlyProviders(user) {
  const identities = user?.identities

  if (Array.isArray(identities) && identities.length > 0) {
    const providers = identities
      .map((identity) => identity?.provider)
      .filter((provider) => typeof provider === 'string' && provider.length > 0)

    if (providers.includes('email')) return null
    if (providers.length > 0) return [...new Set(providers)]
  }

  const provider = user?.app_metadata?.provider
  if (typeof provider === 'string' && provider && provider !== 'email') {
    return [provider]
  }

  return null
}

/**
 * @param {string[]} providers
 * @returns {string}
 */
function oauthOnlyMessage(providers) {
  return `Akun ini masuk lewat ${providers.map(formatProvider).join(' / ')} dan belum punya password. Gunakan fitur "Lupa Password" untuk mengatur password.`
}

/**
 * Verify the current password by signing in again, then update the password.
 * Password values are never logged or returned.
 *
 * @param {{
 *   auth: {
 *     getUser: () => Promise<any>,
 *     signInWithPassword: (credentials: { email: string, password: string }) => Promise<any>,
 *     updateUser: (attributes: { password: string }) => Promise<any>,
 *   },
 * }} supabase
 * @param {{ email?: string | null, current?: string, newPassword?: string, confirm?: string }} input
 * @returns {Promise<PasswordChangeResult>}
 */
export async function changePasswordWithVerification(
  supabase,
  { email, current, newPassword, confirm },
) {
  const validationError = validatePasswordChange({ current, newPassword, confirm })
  if (validationError) return { ok: false, error: validationError }

  if (!email) return { ok: false, error: 'Email pengguna tidak ditemukan' }

  let currentUser = null
  try {
    const { data, error } = await supabase.auth.getUser()
    if (!error) currentUser = data?.user ?? null
  } catch {
    currentUser = null
  }

  const oauthOnlyProviders = getOAuthOnlyProviders(currentUser)
  if (oauthOnlyProviders) {
    return { ok: false, error: oauthOnlyMessage(oauthOnlyProviders) }
  }

  let verification
  try {
    verification = await supabase.auth.signInWithPassword({ email, password: current })
  } catch {
    return { ok: false, error: VERIFICATION_FAILED_MESSAGE }
  }

  if (verification?.error) {
    return {
      ok: false,
      error: isInvalidCredentials(verification.error)
        ? INVALID_CREDENTIALS_MESSAGE
        : VERIFICATION_FAILED_MESSAGE,
    }
  }

  let update
  try {
    update = await supabase.auth.updateUser({ password: newPassword })
  } catch (error) {
    return { ok: false, error: error?.message || UPDATE_FAILED_MESSAGE }
  }

  if (update?.error) {
    return { ok: false, error: update.error.message || UPDATE_FAILED_MESSAGE }
  }

  return { ok: true, error: null }
}
