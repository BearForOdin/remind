import { NextRequest, NextResponse } from 'next/server'
import {
  isMomoConfigured,
  provisionSandboxCredentials,
  readMomoConfig,
  saveMomoConfig,
  triggerMomoRequestToPay,
} from '@/lib/mtn-momo'

export async function GET() {
  const cfg = await readMomoConfig()
  return NextResponse.json({
    environment: cfg.environment,
    configured: isMomoConfigured(cfg),
    hasSubscriptionKey: Boolean(cfg.subscriptionKey),
    apiUser: cfg.apiUser,
    hasApiKey: Boolean(cfg.apiKey),
    callbackHost: cfg.callbackHost,
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const environment =
    body.environment === 'mtnghana' ? 'mtnghana' : 'sandbox'
  const current = await readMomoConfig()

  const subscriptionKey =
    typeof body.subscriptionKey === 'string' && body.subscriptionKey.trim()
      ? body.subscriptionKey.trim()
      : current.subscriptionKey

  let apiUser =
    typeof body.apiUser === 'string' && body.apiUser.trim()
      ? body.apiUser.trim()
      : current.apiUser
  let apiKey =
    typeof body.apiKey === 'string' && body.apiKey.trim()
      ? body.apiKey.trim()
      : current.apiKey

  // Auto-provision MTN Sandbox API User & API Key if only Subscription Key is provided
  if (
    environment === 'sandbox' &&
    subscriptionKey &&
    (!apiUser || !apiKey || body.autoProvision)
  ) {
    const prov = await provisionSandboxCredentials({
      subscriptionKey,
      callbackHost: body.callbackHost || current.callbackHost,
    })
    if (!prov.ok) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          error: prov.error,
        },
        { status: 200 }
      )
    }
    apiUser = prov.apiUser || ''
    apiKey = prov.apiKey || ''
  }

  const saved = await saveMomoConfig({
    environment,
    subscriptionKey,
    apiUser,
    apiKey,
    callbackHost: body.callbackHost,
  })

  let testResult = null
  if (body.sendTest && isMomoConfigured(saved)) {
    testResult = await triggerMomoRequestToPay({
      amount: 200,
      phone: String(body.testPhone || '233595407871'),
      externalId: 'PRU-TEST-001',
      payerMessage: 'Prudential Life Ghana Policy Renewal Test',
      payeeNote: 'PruAI Sandbox Test',
      config: saved,
    })
  }

  return NextResponse.json({
    ok: true,
    environment: saved.environment,
    configured: isMomoConfigured(saved),
    hasSubscriptionKey: Boolean(saved.subscriptionKey),
    apiUser: saved.apiUser,
    hasApiKey: Boolean(saved.apiKey),
    callbackHost: saved.callbackHost,
    testResult,
  })
}
