import { NextRequest, NextResponse } from 'next/server'
import { readJsonResponse } from '@/lib/nasa/read-json-response.mjs'

const DEEPL_KEY = process.env.DEEPL_API_KEY || ''
const DEEPL_BASE = DEEPL_KEY.endsWith(':fx')
  ? 'https://api-free.deepl.com'
  : 'https://api.deepl.com'

async function translateWithMyMemory(text: string, targetLang: string): Promise<string> {
  const lang = targetLang.toLowerCase() || 'id'
  const res = await fetch(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=en|${encodeURIComponent(lang)}`
  )
  const parsed = await readJsonResponse(res)
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
    return text
  }
  const data = parsed.data as { responseData?: { translatedText?: string } }
  return data.responseData?.translatedText || text
}

export async function POST(req: NextRequest) {
  try {
    const { text, target_lang = 'ID' } = await req.json()

    if (!text || typeof text !== 'string') {
      return NextResponse.json({ error: 'Missing text' }, { status: 400 })
    }

    // If no DeepL key, fallback to MyMemory (free, no key needed)
    if (!DEEPL_KEY) {
      const translated = await translateWithMyMemory(text, target_lang)
      return NextResponse.json({
        translated,
        engine: 'mymemory',
      })
    }

    // DeepL translation
    const res = await fetch(`${DEEPL_BASE}/v2/translate`, {
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${DEEPL_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [text],
        target_lang,
        source_lang: 'EN',
      }),
    })

    if (!res.ok) {
      const errText = await res.text()
      console.error('DeepL error:', res.status, errText)
      const translated = await translateWithMyMemory(text, target_lang)
      return NextResponse.json({
        translated,
        engine: 'mymemory-fallback',
      })
    }

    const parsed = await readJsonResponse(res)
    const data = parsed.data as { translations?: Array<{ text?: string }> } | null
    const translated = data?.translations?.[0]?.text || text

    return NextResponse.json({ translated, engine: 'deepl' })
  } catch (e: any) {
    console.error('Translation API error:', e)
    return NextResponse.json({ error: e.message || 'Translation failed' }, { status: 500 })
  }
}
