import { NextRequest, NextResponse } from 'next/server'
import {
  isWhatsAppConfigured,
  readWhatsAppConfig,
  saveWhatsAppConfig,
  sendWhatsAppHelloTemplate,
  sendWhatsAppMessage,
} from '@/lib/whatsapp-cloud'

export async function GET() {
  const cfg = await readWhatsAppConfig()
  return NextResponse.json({
    provider: cfg.provider,
    configured: isWhatsAppConfigured(cfg),
    greenApiUrl: cfg.greenApiUrl,
    greenIdInstance: cfg.greenIdInstance,
    hasGreenToken: Boolean(cfg.greenApiToken),
    phoneNumberId: cfg.phoneNumberId,
    hasToken: Boolean(cfg.accessToken),
    verifyToken: cfg.verifyToken,
    testPhone: cfg.testPhone,
    routeAllToTestPhone: cfg.routeAllToTestPhone,
    webhookPath: '/api/pruai/whatsapp/webhook',
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const saved = await saveWhatsAppConfig({
    provider: body.provider,
    greenApiUrl: body.greenApiUrl,
    greenIdInstance: body.greenIdInstance,
    greenApiToken: body.greenApiToken,
    phoneNumberId: body.phoneNumberId,
    accessToken: body.accessToken,
    verifyToken: body.verifyToken,
    testPhone: body.testPhone,
    routeAllToTestPhone: body.routeAllToTestPhone,
  })

  let testResult = null
  if (body.sendTest && isWhatsAppConfigured(saved) && saved.testPhone) {
    if (body.useHelloTemplate) {
      testResult = await sendWhatsAppHelloTemplate({
        to: saved.testPhone,
        config: saved,
      })
    } else {
      testResult = await sendWhatsAppMessage({
        to: saved.testPhone,
        text: 'Akwaaba! PruAI by Kirulabs is now live on your WhatsApp. Reply *1* to check your policy or click Nudge in the dashboard.',
        buttons: [
          { id: 'menu_policy', title: 'Check My Policy' },
          { id: 'help_momo', title: 'How MoMo Works' },
        ],
        config: saved,
      })
    }
  }

  return NextResponse.json({
    provider: saved.provider,
    configured: isWhatsAppConfigured(saved),
    greenApiUrl: saved.greenApiUrl,
    greenIdInstance: saved.greenIdInstance,
    hasGreenToken: Boolean(saved.greenApiToken),
    phoneNumberId: saved.phoneNumberId,
    hasToken: Boolean(saved.accessToken),
    verifyToken: saved.verifyToken,
    testPhone: saved.testPhone,
    routeAllToTestPhone: saved.routeAllToTestPhone,
    webhookPath: '/api/pruai/whatsapp/webhook',
    testResult,
  })
}
