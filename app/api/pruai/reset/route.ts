import { NextResponse } from 'next/server'
import { computeKpis, resetPruAIState } from '@/lib/pruai-store'

export async function POST() {
  const state = await resetPruAIState()
  return NextResponse.json({
    state,
    kpis: computeKpis(state),
  })
}
