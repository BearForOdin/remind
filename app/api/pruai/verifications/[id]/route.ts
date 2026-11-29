import { NextRequest, NextResponse } from 'next/server'
import {
  appendActivity,
  computeKpis,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  let state = await readPruAIState()
  const target = state.verifications.find((v) => v.id === id)
  if (!target) {
    return NextResponse.json(
      { error: 'Verification not found' },
      { status: 404 }
    )
  }

  state = {
    ...state,
    verifications: state.verifications.map((v) =>
      v.id === id ? { ...v, status: 'verified' } : v
    ),
  }
  state = appendActivity(
    state,
    'Agent',
    `${target.customerName} confirmed ${target.product} terms`,
    id.toUpperCase()
  )

  const saved = await writePruAIState(state)
  return NextResponse.json({
    state: saved,
    kpis: computeKpis(saved),
  })
}
