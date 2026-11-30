import { NextRequest, NextResponse } from 'next/server'
import { handleInboundWhatsAppMessage } from '@/lib/pruai-inbound'
import {
  deleteGreenApiNotification,
  isWhatsAppConfigured,
  readWhatsAppConfig,
  receiveGreenApiNotification,
} from '@/lib/whatsapp-cloud'

const globalLock = globalThis as unknown as {
  __pruaiPollInFlight?: boolean
}

export async function POST(req: NextRequest) {
  if (globalLock.__pruaiPollInFlight) {
    return NextResponse.json({ polled: false, busy: true })
  }

  globalLock.__pruaiPollInFlight = true
  try {
    const cfg = await readWhatsAppConfig()
    if (cfg.provider !== 'greenapi' || !isWhatsAppConfigured(cfg)) {
      return NextResponse.json({ polled: false })
    }

    const notif = await receiveGreenApiNotification(cfg)
    if (!notif || !notif.receiptId) {
      return NextResponse.json({ polled: true, processed: false })
    }

    await deleteGreenApiNotification(cfg, notif.receiptId)

    const body = notif.body
    if (body?.typeWebhook !== 'incomingMessageReceived') {
      return NextResponse.json({ polled: true, processed: false })
    }

    const rawSender = body.senderData?.chatId || body.senderData?.sender || ''
    if (rawSender.endsWith('@g.us')) {
      return NextResponse.json({ polled: true, processed: false })
    }

    const msgData = body.messageData
    const isImage = msgData?.typeMessage === 'imageMessage'
    const rawBody = (
      msgData?.textMessageData?.textMessage ||
      msgData?.extendedTextMessageData?.text ||
      ''
    ).trim()

    if (!rawBody && !isImage) {
      return NextResponse.json({ polled: true, processed: false })
    }

    const appOrigin =
      process.env.NEXT_PUBLIC_APP_URL ||
      req.nextUrl.origin ||
      'http://localhost:3000'

    const dedupeKey = String(body.idMessage || `receipt-${notif.receiptId}`)
    const result = await handleInboundWhatsAppMessage({
      dedupeKey,
      rawPhone: rawSender,
      rawBody,
      isImage,
      appOrigin,
      config: cfg,
    })

    return NextResponse.json({
      polled: true,
      ...result,
    })
  } finally {
    globalLock.__pruaiPollInFlight = false
  }
}
