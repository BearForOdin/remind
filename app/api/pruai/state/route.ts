import { NextResponse } from 'next/server'
import { computeKpis, readPruAIState } from '@/lib/pruai-store'
import { isWhatsAppConfigured, readWhatsAppConfig } from '@/lib/whatsapp-cloud'

export async function GET() {
  const [state, waCfg] = await Promise.all([
    readPruAIState(),
    readWhatsAppConfig(),
  ])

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
