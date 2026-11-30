import { NextRequest, NextResponse } from 'next/server'
import { EXTRA_CSV_POLICIES, LanguageCode, PolicyRecord } from '@/lib/pruai-data'
import {
  appendActivity,
  computeKpis,
  parsePoliciesCsv,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') || ''
  let state = await readPruAIState()

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'CSV file required' }, { status: 400 })
    }
    const text = await file.text()
    const parsed = parsePoliciesCsv(text)
    if (parsed.length === 0) {
      return NextResponse.json(
        { error: 'No valid policy rows found in CSV' },
        { status: 400 }
      )
    }

    state = {
      ...state,
      policies: [...parsed, ...state.policies],
      csvImported: true,
    }
    state = appendActivity(
      state,
      'Persistency',
      `Imported ${parsed.length} policies from ${file.name}`,
      'CSV-UPLOAD'
    )
    const saved = await writePruAIState(state)
    return NextResponse.json({
      imported: parsed.length,
      state: saved,
      kpis: computeKpis(saved),
    })
  }

  const body = await req.json()

  if (body.mode === 'refresh_nudges') {
    state = {
      ...state,
      policies: state.policies.map((p) => ({
        ...p,
        status: 'overdue',
      })),
    }
    state = appendActivity(
      state,
      'Persistency',
      'Reset all policies to Overdue for fresh nudging',
      'NUDGE-RESET'
    )
    const saved = await writePruAIState(state)
    return NextResponse.json({ state: saved, kpis: computeKpis(saved) })
  }

  if (body.mode === 'sample_csv') {
    if (!state.csvImported) {
      const existingIds = new Set(state.policies.map((p) => p.id))
      const toAdd = EXTRA_CSV_POLICIES.filter((p) => !existingIds.has(p.id))
      state = {
        ...state,
        policies: [...state.policies, ...toAdd],
        csvImported: true,
      }
      state = appendActivity(
        state,
        'Persistency',
        `Loaded sample pilot CSV (${toAdd.length} policies)`,
        'CSV-SAMPLE'
      )
      state = await writePruAIState(state)
    }
    return NextResponse.json({ state, kpis: computeKpis(state) })
  }

  const monthlyPremium = Math.max(50, Number(body.monthlyPremium) || 200)
  const newPolicy: PolicyRecord = {
    id: `pol-${Date.now()}`,
    policyNumber:
      String(body.policyNumber || '').trim() ||
      `PRU-${Math.floor(10000 + Math.random() * 89999)}`,
    holderName: String(body.holderName || 'New Policyholder').trim(),
    phone: body.phone ? String(body.phone).trim() : undefined,
    city: String(body.city || 'Accra').trim(),
    product: body.product || 'Farewell Plan',
    monthlyPremium,
    overdueAmount: Math.max(
      monthlyPremium,
      Number(body.overdueAmount) || monthlyPremium
    ),
    daysPastDue: Math.max(1, Number(body.daysPastDue) || 15),
    preferredLanguage: (body.preferredLanguage as LanguageCode) || 'tw',
    status: 'overdue',
  }

  state = {
    ...state,
    policies: [newPolicy, ...state.policies],
  }
  state = appendActivity(
    state,
    'Persistency',
    `Added overdue policy for ${newPolicy.holderName}`,
    newPolicy.policyNumber
  )
  const saved = await writePruAIState(state)
  return NextResponse.json({
    policy: newPolicy,
    state: saved,
    kpis: computeKpis(saved),
  })
}
