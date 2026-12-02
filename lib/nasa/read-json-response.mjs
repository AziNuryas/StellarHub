// Read a fetch Response safely.
// Never throws on non-OK status or non-JSON body.
// `ok`/`status` are preserved so callers can check `res.ok` BEFORE using data.
export async function readJsonResponse(res) {
  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  return { ok: res.ok, status: res.status, data, text }
}
