import { NextRequest, NextResponse } from 'next/server'
import {
  disconnectBaileysSession,
  getBaileysStatus,
  startBaileysSession,
} from '@/lib/baileys-service'
import { saveWhatsAppConfig } from '@/lib/whatsapp-cloud'

export async function GET(req: NextRequest) {
  const origin =
    process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || 'http://localhost:3000'
  let snapshot = await getBaileysStatus()

  // Auto-resume saved session if server restarted
  if (snapshot.status === 'disconnected' && snapshot.hasSavedSession) {
    snapshot = await startBaileysSession(origin)
  }

  return NextResponse.json(snapshot)
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const action = String(body.action || 'start')
  const origin =
    process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || 'http://localhost:3000'

  if (action === 'disconnect') {
    const snapshot = await disconnectBaileysSession()
    return NextResponse.json(snapshot)
  }

  await saveWhatsAppConfig({ provider: 'baileys' })
  const snapshot = await startBaileysSession(origin)
  return NextResponse.json(snapshot)
}
