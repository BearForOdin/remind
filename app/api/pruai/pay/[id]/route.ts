import { NextRequest, NextResponse } from 'next/server'
import {
  appendActivity,
  computeKpis,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'
import {
  isWhatsAppConfigured,
  normalizeGhanaPhone,
  readWhatsAppConfig,
  sendWhatsAppMessage,
} from '@/lib/whatsapp-cloud'

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const state = await readPruAIState()
  const policy = state.policies.find((p) => p.id === id)
  if (!policy) {
    return NextResponse.json({ error: 'Policy not found' }, { status: 404 })
  }
  return NextResponse.json({ policy })
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const body = await req.json().catch(() => ({}))
  const network = String(body.network || 'MTN MoMo').trim()
  const inputPhone = String(body.momoPhone || '').trim()

  let state = await readPruAIState()
  const policy = state.policies.find((p) => p.id === id)
  if (!policy) {
    return NextResponse.json({ error: 'Policy not found' }, { status: 404 })
  }

  const ref = `MOMO-${Math.floor(100000 + Math.random() * 900000)}`
  const paidAt = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  state = {
    ...state,
    policies: state.policies.map((p) =>
      p.id === policy.id ? { ...p, status: 'recovered' } : p
    ),
  }
  state = appendActivity(
    state,
    'Persistency',
    `1-Tap ${network} link paid GHS ${policy.overdueAmount} (${policy.policyNumber})`,
    ref
  )

  const cfg = await readWhatsAppConfig()
  const targetRaw = inputPhone || policy.phone || cfg.testPhone
  const targetPhone = cfg.routeAllToTestPhone
    ? cfg.testPhone
    : normalizeGhanaPhone(targetRaw)

  let whatsappDelivered = false
  if (isWhatsAppConfigured(cfg) && targetPhone) {
    const firstName = policy.holderName.split(' ')[0]
    const receiptText =
      policy.preferredLanguage === 'tw'
        ? `Medaase ${firstName}! Official Prudential Receipt: GHS ${policy.overdueAmount}.00 via ${network} (Ref: ${ref}). Wo policy ${policy.policyNumber} asan ayɛ ACTIVE.`
        : `Thank you ${firstName}! Official Prudential Receipt: GHS ${policy.overdueAmount}.00 via ${network} (Ref: ${ref}). Policy ${policy.policyNumber} is now ACTIVE.`

    const sendRes = await sendWhatsAppMessage({
      to: targetPhone,
      text: receiptText,
      config: cfg,
    })
    whatsappDelivered = sendRes.ok

    const nextPending = { ...(state.pendingPhoneActions || {}) }
    delete nextPending[targetPhone]

    state = {
      ...state,
      pendingPhoneActions: nextPending,
      liveMessages: [
        ...(state.liveMessages || []).slice(-29),
        {
          id: sendRes.messageId || `pay-link-${Date.now()}`,
          direction: 'outbound',
          phone: targetPhone,
          text: receiptText,
          timestamp: paidAt,
          delivered: sendRes.ok,
        },
      ],
    }
  }

  const saved = await writePruAIState(state)
  const updatedPolicy = saved.policies.find((p) => p.id === policy.id)

  return NextResponse.json({
    ok: true,
    reference: ref,
    paidAt,
    network,
    whatsappDelivered,
    policy: updatedPolicy,
    kpis: computeKpis(saved),
  })
}
