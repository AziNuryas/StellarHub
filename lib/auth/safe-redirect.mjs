const FALLBACK_PATH = '/feed'

export function resolveSafeRedirect(next, origin) {
  if (typeof next !== 'string' || !next.startsWith('/')) return FALLBACK_PATH

  try {
    const base = new URL(origin)
    const target = new URL(next, base)
    if (target.origin !== base.origin) return FALLBACK_PATH
    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return FALLBACK_PATH
  }
}
