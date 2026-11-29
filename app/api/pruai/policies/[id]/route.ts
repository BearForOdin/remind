import { NextRequest, NextResponse } from 'next/server'
import { PolicyStatus } from '@/lib/pruai-data'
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
  const status = body.status as PolicyStatus | undefined
  const note = body.note as string | undefined

  if (!status) {
    return NextResponse.json({ error: 'status is required' }, { status: 400 })
  }

  let state = await readPruAIState()
  const target = state.policies.find((p) => p.id === id)
  if (!target) {
    return NextResponse.json({ error: 'Policy not found' }, { status: 404 })
  }

  state = {
    ...state,
    policies: state.policies.map((p) =>
      p.id === id ? { ...p, status } : p
    ),
  }

  const ref =
    status === 'recovered'
      ? `MOMO-${Math.floor(100000 + Math.random() * 900000)}`
      : target.policyNumber

  state = appendActivity(
    state,
    status === 'opted_out' ? 'Compliance' : 'Persistency',
    note || `Policy ${target.policyNumber} marked ${status}`,
    ref
  )

  const saved = await writePruAIState(state)
  return NextResponse.json({
    reference: ref,
    state: saved,
    kpis: computeKpis(saved),
  })
}
