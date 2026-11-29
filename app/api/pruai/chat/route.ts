import { NextRequest, NextResponse } from 'next/server'
import { LanguageCode, generateFreeTextReply } from '@/lib/pruai-data'

async function tryGeminiReply(
  message: string,
  language: LanguageCode,
  contextName: string
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null

  const langMap: Record<LanguageCode, string> = {
    en: 'clear Ghanaian English',
    tw: 'natural Asante Twi (polite, clear)',
    pidgin: 'friendly Ghanaian Pidgin',
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are PruAI, a concise WhatsApp assistant for Prudential Life Insurance Ghana speaking to ${contextName}. Reply in ${langMap[language]} in 1-2 short sentences max. Rules: Farewell Plan waiting period is 6 months natural death (instant accidental), Hospital Cash is 30 days illness, MoMo payments go directly to Prudential (*713*PRU#), never invent policy balances or make binding payout promises. Customer wrote: "${message}"`,
                },
              ],
            },
          ],
        }),
      }
    )
    if (!res.ok) return null
    const data = await res.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
    return text || null
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const message = String(body.message || '').trim()
  const language = (body.language as LanguageCode) || 'en'
  const contactName = String(body.contactName || 'Customer')

  if (!message) {
    return NextResponse.json({ error: 'message is required' }, { status: 400 })
  }

  if (
    message.toLowerCase().includes('stop') ||
    message.toLowerCase().includes('opt out')
  ) {
    return NextResponse.json({
      reply: generateFreeTextReply(message, language),
      optedOut: true,
      liveAI: false,
    })
  }

  const liveReply = await tryGeminiReply(message, language, contactName)
  return NextResponse.json({
    reply: liveReply || generateFreeTextReply(message, language),
    optedOut: false,
    liveAI: Boolean(liveReply),
  })
}
