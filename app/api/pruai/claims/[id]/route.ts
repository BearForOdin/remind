import { NextRequest, NextResponse } from 'next/server'
import {
  appendActivity,
  computeKpis,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const body = await req.json()
  const decision = body.decision as 'paid' | 'escalated'

  if (decision !== 'paid' && decision !== 'escalated') {
    return NextResponse.json(
      { error: 'decision must be paid or escalated' },
      { status: 400 }
    )
  }

  let state = await readPruAIState()
  const target = state.claims.find((c) => c.id === id)
  if (!target) {
    return NextResponse.json({ error: 'Claim not found' }, { status: 404 })
  }

  const ref =
    decision === 'paid'
      ? `PRU-${Math.floor(10000 + Math.random() * 90000)}`
      : target.claimRef

  state = {
    ...state,
    claims: state.claims.map((c) =>
      c.id === id ? { ...c, status: decision } : c
    ),
  }

  state = appendActivity(
    state,
    'Claims',
    decision === 'paid'
      ? `Approved GHS ${target.claimedAmount.toLocaleString()} MoMo payout`
      : `Held & escalated ${target.claimRef} to officer`,
    ref
  )

  const saved = await writePruAIState(state)
  return NextResponse.json({
    reference: ref,
    state: saved,
    kpis: computeKpis(saved),
  })
}
