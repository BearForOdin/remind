import { promises as fs } from 'fs'
import path from 'path'
import {
  AgentVerificationRecord,
  ClaimScenario,
  EXTRA_CSV_POLICIES,
  INITIAL_CLAIMS,
  INITIAL_POLICIES,
  INITIAL_VERIFICATIONS,
  LanguageCode,
  PolicyRecord,
  PolicyStatus,
} from './pruai-data'

export interface PruAIActivity {
  id: string
  timestamp: string
  module: 'Persistency' | 'Agent' | 'Claims' | 'Compliance'
  summary: string
  ref: string
}

export interface LiveWhatsAppLog {
  id: string
  direction: 'outbound' | 'inbound'
  phone: string
  text: string
  timestamp: string
  delivered?: boolean
}

export interface PendingPhoneAction {
  key: string
  id: string
  title: string
}

export interface PruAIState {
  policies: PolicyRecord[]
  verifications: AgentVerificationRecord[]
  claims: ClaimScenario[]
  activities: PruAIActivity[]
  liveMessages?: LiveWhatsAppLog[]
  pendingPhoneActions?: Record<string, PendingPhoneAction[]>
  processedWaIds?: string[]
  csvImported: boolean
  updatedAt: string
}

const DATA_DIR = path.join(process.cwd(), '.data')
const DB_FILE = path.join(DATA_DIR, 'pruai-state.json')

function createInitialState(): PruAIState {
  return {
    policies: INITIAL_POLICIES.map((p) => ({ ...p })),
    verifications: INITIAL_VERIFICATIONS.map((v) => ({ ...v })),
    claims: INITIAL_CLAIMS.map((c) => ({
      ...c,
      extractedFields: c.extractedFields.map((f) => ({ ...f })),
      ruleChecks: c.ruleChecks.map((r) => ({ ...r })),
    })),
    activities: [
      {
        id: 'act-1',
        timestamp: '09:30 AM',
        module: 'Compliance',
        summary: 'Act 843 PII masking & NIC rulebook initialized',
        ref: 'SYS-INIT',
      },
      {
        id: 'act-2',
        timestamp: '10:05 AM',
        module: 'Persistency',
        summary: 'Loaded initial overdue portfolio (5 policies)',
        ref: 'PILOT-GH',
      },
    ],
    csvImported: false,
    updatedAt: new Date().toISOString(),
  }
}

export async function readPruAIState(): Promise<PruAIState> {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf-8')
    return JSON.parse(raw) as PruAIState
  } catch {
    const initial = createInitialState()
    await writePruAIState(initial)
    return initial
  }
}

export async function writePruAIState(state: PruAIState): Promise<PruAIState> {
  const next: PruAIState = {
    ...state,
    updatedAt: new Date().toISOString(),
  }
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(DB_FILE, JSON.stringify(next, null, 2), 'utf-8')
  return next
}

export async function resetPruAIState(): Promise<PruAIState> {
  const initial = createInitialState()
  return writePruAIState(initial)
}

export function appendActivity(
  state: PruAIState,
  module: PruAIActivity['module'],
  summary: string,
  ref: string
): PruAIState {
  const time = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  return {
    ...state,
    activities: [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: time,
        module,
        summary,
        ref,
      },
      ...state.activities.slice(0, 19),
    ],
  }
}

export function computeKpis(state: PruAIState) {
  const savedPolicies = state.policies.filter(
    (p) => p.status === 'recovered' || p.status === 'holiday_approved'
  )
  const addedAPE = savedPolicies.reduce(
    (sum, p) => sum + p.monthlyPremium * 12,
    0
  )

  const verifiedCount = state.verifications.filter(
    (v) => v.status === 'verified'
  ).length
  const verifiedPct =
    state.verifications.length > 0
      ? Math.round((verifiedCount / state.verifications.length) * 100)
      : 100

  const blockedGHS = state.claims
    .filter(
      (c) =>
        (c.verdict === 'fraud_flag' || c.verdict === 'rule_hold') &&
        (c.status === 'audited' || c.status === 'escalated')
    )
    .reduce((sum, c) => sum + c.claimedAmount, 0)

  return {
    recoveredAPE: 120000 + addedAPE,
    persistencyLift: Number((10.2 + savedPolicies.length * 1.1).toFixed(1)),
    verifiedPct,
    blockedGHS: 14400 + blockedGHS,
    recoveredCount: savedPolicies.length,
    totalPolicies: state.policies.length,
  }
}

export function parsePoliciesCsv(csvText: string): PolicyRecord[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  if (lines.length < 2) return []

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())
  const idx = (name: string, fallback: number) => {
    const found = headers.findIndex((h) => h.includes(name))
    return found >= 0 ? found : fallback
  }

  const validProducts = [
    'Farewell Plan',
    'Edusave',
    'Hospital Cash',
    'WealthMaster',
  ] as const

  const parsed: PolicyRecord[] = []
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
    if (cols.length < 2) continue

    const holderName = cols[idx('name', 1)] || `Customer ${i}`
    const policyNumber =
      cols[idx('policy', 0)] || `PRU-${Math.floor(10000 + Math.random() * 89999)}`
    const rawProduct = cols[idx('product', 2)] || 'Farewell Plan'
    const product =
      validProducts.find((p) =>
        rawProduct.toLowerCase().includes(p.toLowerCase().split(' ')[0])
      ) ?? 'Farewell Plan'

    const monthlyPremium = Math.max(
      50,
      Number(cols[idx('monthly', 3)] || cols[idx('premium', 3)]) || 200
    )
    const overdueAmount = Math.max(
      monthlyPremium,
      Number(cols[idx('overdue', 4)]) || monthlyPremium
    )
    const daysPastDue = Math.max(1, Number(cols[idx('days', 5)]) || 25)
    const rawLang = (cols[idx('lang', 6)] || 'en').toLowerCase()
    const preferredLanguage: LanguageCode = rawLang.startsWith('tw')
      ? 'tw'
      : rawLang.startsWith('pid')
      ? 'pidgin'
      : 'en'
    const city = cols[idx('city', 7)] || 'Accra'

    parsed.push({
      id: `pol-csv-${Date.now()}-${i}`,
      policyNumber,
      holderName,
      city,
      product,
      monthlyPremium,
      overdueAmount,
      daysPastDue,
      preferredLanguage,
      status: 'overdue' as PolicyStatus,
    })
  }

  return parsed
}

export function getSampleCsvText(): string {
  const rows = [
    'policyNumber,holderName,product,monthlyPremium,overdueAmount,daysPastDue,language,city',
    ...EXTRA_CSV_POLICIES.map(
      (p) =>
        `${p.policyNumber},${p.holderName},${p.product},${p.monthlyPremium},${p.overdueAmount},${p.daysPastDue},${p.preferredLanguage},${p.city}`
    ),
    'PRU-29841,Efua Mensah-Bonsu,Farewell Plan,250,500,32,tw,Kumasi',
  ]
  return rows.join('\n')
}

export function buildPilotReportCsv(state: PruAIState): string {
  const kpis = computeKpis(state)
  const lines = [
    'Section,Reference,Name,Product,Amount_GHS,Status,Detail',
    `SUMMARY,PILOT-60D,Prudential Life Ghana,All Products,${kpis.recoveredAPE},ACTIVE,Persistency Lift +${kpis.persistencyLift}% | Verified Sales ${kpis.verifiedPct}% | Leakage Blocked GHS ${kpis.blockedGHS}`,
    ...state.policies.map(
      (p) =>
        `POLICY,${p.policyNumber},"${p.holderName}",${p.product},${p.overdueAmount},${p.status.toUpperCase()},${p.daysPastDue}d late (${p.preferredLanguage})`
    ),
    ...state.verifications.map(
      (v) =>
        `AGENT_VERIFY,${v.id},"${v.customerName}",${v.product},${v.monthlyPremium},${v.status.toUpperCase()},Agent ${v.agentName}`
    ),
    ...state.claims.map(
      (c) =>
        `CLAIM,${c.claimRef},"${c.claimantName}",${c.product},${c.claimedAmount},${c.status.toUpperCase()},"${c.verdictLabel} (Risk ${c.fraudScore}%)"`
    ),
  ]
  return lines.join('\n')
}
