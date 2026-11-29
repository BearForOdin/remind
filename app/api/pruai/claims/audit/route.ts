import { NextRequest, NextResponse } from 'next/server'
import { ClaimScenario } from '@/lib/pruai-data'
import {
  appendActivity,
  computeKpis,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'

async function tryGeminiVisionAudit(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<Partial<ClaimScenario> | null> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null

  try {
    const base64 = fileBuffer.toString('base64')
    const prompt =
      'You are an insurance claims verifier for Prudential Life Insurance Ghana. Inspect this uploaded hospital or claim document image. Return ONLY valid JSON with keys: claimantName (string), facility (string), claimedAmount (number in GHS), verdict ("approve" | "rule_hold" | "fraud_flag"), verdictLabel (short string), fraudScore (0-100 number), extractedFields (array of {label, value, flagged?: boolean} max 4 items), ruleChecks (array of {label, detail, status: "pass"|"fail"} max 3 items).'

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    )

    if (!res.ok) return null
    const data = await res.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!rawText) return null
    const parsed = JSON.parse(rawText)
    return {
      claimantName: parsed.claimantName || `Uploaded Claim (${fileName})`,
      facility: parsed.facility || 'Uploaded Medical Facility',
      claimedAmount: Number(parsed.claimedAmount) || 900,
      verdict: parsed.verdict || 'approve',
      verdictLabel: parsed.verdictLabel || 'AI Vision Audit Complete',
      fraudScore: Number(parsed.fraudScore) || 8,
      extractedFields: Array.isArray(parsed.extractedFields)
        ? parsed.extractedFields.slice(0, 4)
        : undefined,
      ruleChecks: Array.isArray(parsed.ruleChecks)
        ? parsed.ruleChecks.slice(0, 3)
        : undefined,
    }
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') || ''
  let state = await readPruAIState()

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const claimId = formData.get('claimId') as string | null

    if (!file) {
      return NextResponse.json({ error: 'File required' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const mimeType = file.type || 'image/png'
    const aiResult = await tryGeminiVisionAudit(buffer, mimeType, file.name)

    const targetId = claimId || state.claims[0]?.id
    state = {
      ...state,
      claims: state.claims.map((c) => {
        if (c.id !== targetId) return c
        if (aiResult) {
          return {
            ...c,
            ...aiResult,
            status: 'audited',
          }
        }
        return {
          ...c,
          status: 'audited',
          extractedFields: [
            ...c.extractedFields.slice(0, 3),
            {
              label: 'Uploaded File',
              value: `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`,
            },
          ],
        }
      }),
    }

    const auditedClaim = state.claims.find((c) => c.id === targetId)
    state = appendActivity(
      state,
      'Claims',
      `Audited uploaded doc "${file.name}" (${aiResult ? 'Gemini Vision' : 'Rules Engine'})`,
      auditedClaim?.claimRef || 'CLM-DOC'
    )
    const saved = await writePruAIState(state)
    return NextResponse.json({
      claim: auditedClaim,
      usedLiveVision: Boolean(aiResult),
      state: saved,
      kpis: computeKpis(saved),
    })
  }

  const body = await req.json()
  const claimId = String(body.claimId || '')
  const existing = state.claims.find((c) => c.id === claimId)
  if (!existing) {
    return NextResponse.json({ error: 'Claim not found' }, { status: 404 })
  }

  state = {
    ...state,
    claims: state.claims.map((c) =>
      c.id === claimId ? { ...c, status: 'audited' } : c
    ),
  }
  state = appendActivity(
    state,
    'Claims',
    `Completed audit: ${existing.verdictLabel}`,
    existing.claimRef
  )

  const saved = await writePruAIState(state)
  return NextResponse.json({
    claim: saved.claims.find((c) => c.id === claimId),
    state: saved,
    kpis: computeKpis(saved),
  })
}
