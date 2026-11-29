import { NextRequest, NextResponse } from 'next/server'
import { AgentVerificationRecord, LanguageCode, PRODUCT_RULES } from '@/lib/pruai-data'
import {
  appendActivity,
  computeKpis,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const customerName = String(body.customerName || '').trim()
  const agentName = String(body.agentName || 'Kofi Mensah').trim()
  const product =
    (body.product as keyof typeof PRODUCT_RULES) || 'Farewell Plan'
  const monthlyPremium = Math.max(50, Number(body.monthlyPremium) || 200)
  const language = (body.language as LanguageCode) || 'tw'

  if (!customerName) {
    return NextResponse.json(
      { error: 'Customer name is required' },
      { status: 400 }
    )
  }

  const rule = PRODUCT_RULES[product] || PRODUCT_RULES['Farewell Plan']
  const coverAmount = monthlyPremium * rule.multiplier
  const id = `ver-${Date.now()}`
  const timestamp = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  const record: AgentVerificationRecord = {
    id,
    agentName,
    customerName,
    product,
    monthlyPremium,
    language,
    status: 'pending',
    timestamp,
  }

  let state = await readPruAIState()
  state = {
    ...state,
    verifications: [record, ...state.verifications],
  }
  state = appendActivity(
    state,
    'Agent',
    `Sent ${language.toUpperCase()} welcome check to ${customerName} (${product})`,
    id.toUpperCase()
  )
  const saved = await writePruAIState(state)

  return NextResponse.json({
    verification: record,
    coverAmount,
    waitingPeriod: rule.waitingPeriod,
    state: saved,
    kpis: computeKpis(saved),
  })
}
