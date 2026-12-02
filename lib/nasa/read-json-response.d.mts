export interface JsonResponseResult {
  ok: boolean
  status: number
  data: any | null
  text: string
}

export function readJsonResponse(res: Response): Promise<JsonResponseResult>
