export function createRateLimiter({ limit, windowMs, now = Date.now, maxEntries = 10000 }) {
  const buckets = new Map()

  function prune(timestamp) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= timestamp) buckets.delete(key)
    }

    if (buckets.size <= maxEntries) return

    let excess = buckets.size - maxEntries
    for (const key of buckets.keys()) {
      if (excess <= 0) break
      buckets.delete(key)
      excess -= 1
    }
  }

  return {
    check(key) {
      const timestamp = now()
      let bucket = buckets.get(key)

      if (!bucket || timestamp >= bucket.resetAt) {
        bucket = { count: 0, resetAt: timestamp + windowMs }
        buckets.set(key, bucket)
        if (buckets.size > maxEntries) prune(timestamp)
      }

      if (bucket.count >= limit) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterMs: Math.max(0, bucket.resetAt - timestamp),
        }
      }

      bucket.count += 1
      return { allowed: true, remaining: limit - bucket.count, retryAfterMs: 0 }
    },
  }
}
