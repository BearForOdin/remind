import { NextRequest, NextResponse } from 'next/server'
import {
  getBaileysStatus,
  startBaileysSession,
} from '@/lib/baileys-service'
import { computeKpis, readPruAIState } from '@/lib/pruai-store'
import { isWhatsAppConfigured, readWhatsAppConfig } from '@/lib/whatsapp-cloud'

export async function GET(req: NextRequest) {
  const [state, waCfg] = await Promise.all([
    readPruAIState(),
    readWhatsAppConfig(),
  ])

  if (waCfg.provider === 'baileys') {
    const b = await getBaileysStatus()
    if (b.status === 'disconnected' && b.hasSavedSession) {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL ||
        req.nextUrl.origin ||
        'http://localhost:3000'
      startBaileysSession(origin).catch(() => {})
    }
  }

  return NextResponse.json({
    ...state,
    kpis: computeKpis(state),
    integrations: {
      geminiLive: Boolean(process.env.GEMINI_API_KEY),
      abenaVoiceLive: Boolean(process.env.ABENA_API_KEY),
      whatsappLive: isWhatsAppConfigured(waCfg),
      whatsappProvider: waCfg.provider,
      whatsappTestPhone: waCfg.testPhone,
      persistence: 'local-json',
    },
  })
}
