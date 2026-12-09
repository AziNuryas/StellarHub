export const DELETE_CONFIRMATION = 'HAPUS AKUN SAYA'

const INVALID_SESSION_MESSAGE = 'Sesi tidak valid'
const DELETE_FAILED_MESSAGE = 'Gagal menghapus akun'

/**
 * @typedef {{ ok: true, error: null } | { ok: false, error: string }} DeleteAccountResult
 */

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidDeleteConfirmation(value) {
  return value === DELETE_CONFIRMATION
}

/**
 * Delete only the authenticated user through the Supabase admin API.
 * No user ids, secrets, or password values are logged here.
 *
 * @param {{ auth: { admin: { deleteUser: (userId: string) => Promise<any> } } }} admin
 * @param {string | null | undefined} userId
 * @returns {Promise<DeleteAccountResult>}
 */
export async function deleteAuthUser(admin, userId) {
  if (!userId) return { ok: false, error: INVALID_SESSION_MESSAGE }

  try {
    const { error } = await admin.auth.admin.deleteUser(userId)

    if (error) {
      return { ok: false, error: error.message || DELETE_FAILED_MESSAGE }
    }

    return { ok: true, error: null }
  } catch (error) {
    return { ok: false, error: error?.message || DELETE_FAILED_MESSAGE }
  }
}
