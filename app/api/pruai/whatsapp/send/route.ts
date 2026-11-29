import { NextRequest, NextResponse } from 'next/server'
import {
  appendActivity,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'
import {
  WhatsAppButton,
  isWhatsAppConfigured,
  normalizeGhanaPhone,
  readWhatsAppConfig,
  sendWhatsAppMessage,
} from '@/lib/whatsapp-cloud'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const text = String(body.text || '').trim()
  const buttons = Array.isArray(body.buttons)
    ? (body.buttons as WhatsAppButton[])
    : undefined
  const ref = String(body.ref || 'WHATSAPP')

  if (!text) {
    return NextResponse.json({ error: 'text is required' }, { status: 400 })
  }

  const cfg = await readWhatsAppConfig()
  if (!isWhatsAppConfigured(cfg)) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: 'WhatsApp not connected yet.',
      },
      { status: 200 }
    )
  }

  const targetPhone = cfg.routeAllToTestPhone
    ? cfg.testPhone
    : normalizeGhanaPhone(String(body.to || cfg.testPhone))

  const result = await sendWhatsAppMessage({
    to: targetPhone,
    text,
    buttons,
    config: cfg,
  })

  if (result.ok) {
    let state = await readPruAIState()
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })

    const pendingMap = { ...(state.pendingPhoneActions || {}) }
    if (buttons && buttons.length > 0) {
      pendingMap[targetPhone] = buttons.map((b, idx) => ({
        key: String(idx + 1),
        id: b.id,
        title: b.title,
      }))
    }

    state = {
      ...state,
      pendingPhoneActions: pendingMap,
      liveMessages: [
        ...(state.liveMessages || []).slice(-29),
        {
          id: result.messageId || `wa-out-${Date.now()}`,
          direction: 'outbound',
          phone: targetPhone,
          text,
          timestamp: time,
          delivered: true,
        },
      ],
    }
    state = appendActivity(
      state,
      'Persistency',
      `Sent live WhatsApp (${cfg.provider}) to ${targetPhone}`,
      ref
    )
    await writePruAIState(state)
  }

  return NextResponse.json({
    ...result,
    provider: cfg.provider,
    configured: true,
  })
}
