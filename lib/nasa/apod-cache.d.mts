export interface ApodCacheEntry<T = any> {
  data: T
  cachedAt: number
}

export interface ApodCache {
  buildKey(searchParams: URLSearchParams): string
  get(key: string): ApodCacheEntry | null
  set(key: string, data: any): void
}

export function createApodCache(): ApodCache
