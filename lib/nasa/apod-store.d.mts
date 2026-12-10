export interface ApodStore {
  read(cacheKey: string): Promise<{ payload: any; error: string | null }>
  write(cacheKey: string, payload: any): Promise<{ error: string | null }>
}

export function createApodStore(client: { from(table: string): any }): ApodStore
