export type LanguageCode = 'en' | 'tw' | 'pidgin'

export type PolicyStatus =
  | 'overdue'
  | 'contacted'
  | 'recovered'
  | 'holiday_approved'
  | 'opted_out'

export interface PolicyRecord {
  id: string
  policyNumber: string
  holderName: string
  phone?: string
  city: string
  product: 'Farewell Plan' | 'Edusave' | 'Hospital Cash' | 'WealthMaster'
  monthlyPremium: number
  overdueAmount: number
  daysPastDue: number
  preferredLanguage: LanguageCode
  status: PolicyStatus
}

export interface AgentVerificationRecord {
  id: string
  agentName: string
  customerName: string
  product: string
  monthlyPremium: number
  language: LanguageCode
  status: 'pending' | 'verified'
  timestamp: string
}

export interface ClaimRuleCheck {
  label: string
  detail: string
  status: 'pass' | 'fail'
}

export interface ClaimScenario {
  id: string
  claimRef: string
  claimantName: string
  policyNumber: string
  product: 'Hospital Cash' | 'Farewell Plan'
  facility: string
  claimedAmount: number
  extractedFields: {
    label: string
    value: string
    flagged?: boolean
  }[]
  ruleChecks: ClaimRuleCheck[]
  verdict: 'approve' | 'rule_hold' | 'fraud_flag'
  verdictLabel: string
  fraudScore: number
  status: 'pending' | 'audited' | 'paid' | 'escalated'
}

export interface ChatAction {
  id: string
  label: string
  variant: 'momo' | 'secondary' | 'confirm'
  payload: string
}

export interface ChatMessage {
  id: string
  sender: 'ai' | 'customer' | 'system'
  text: string
  timestamp: string
  voiceNote?: {
    duration: string
    label: string
    transcript: string
  }
  actions?: ChatAction[]
  receipt?: {
    title: string
    amount: string
    reference: string
  }
}

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  tw: 'Twi',
  pidgin: 'Pidgin',
}

export const INITIAL_POLICIES: PolicyRecord[] = [
  {
    id: 'pol-selasi',
    policyNumber: 'PRU-89540',
    holderName: 'Selasi',
    phone: '0595407871',
    city: 'Accra',
    product: 'Farewell Plan',
    monthlyPremium: 200,
    overdueAmount: 400,
    daysPastDue: 24,
    preferredLanguage: 'en',
    status: 'overdue',
  },
  {
    id: 'pol-1',
    policyNumber: 'PRU-88412',
    holderName: 'Akosua Mensah',
    city: 'Kumasi',
    product: 'Farewell Plan',
    monthlyPremium: 200,
    overdueAmount: 400,
    daysPastDue: 34,
    preferredLanguage: 'tw',
    status: 'overdue',
  },
  {
    id: 'pol-2',
    policyNumber: 'PRU-73109',
    holderName: 'Kwame Boateng',
    city: 'Accra',
    product: 'Edusave',
    monthlyPremium: 350,
    overdueAmount: 350,
    daysPastDue: 21,
    preferredLanguage: 'en',
    status: 'overdue',
  },
  {
    id: 'pol-3',
    policyNumber: 'PRU-61945',
    holderName: 'Nii Armah Tetteh',
    city: 'Tema',
    product: 'Hospital Cash',
    monthlyPremium: 150,
    overdueAmount: 300,
    daysPastDue: 42,
    preferredLanguage: 'pidgin',
    status: 'overdue',
  },
  {
    id: 'pol-4',
    policyNumber: 'PRU-90251',
    holderName: 'Abena Osei-Bonsu',
    city: 'Takoradi',
    product: 'WealthMaster',
    monthlyPremium: 500,
    overdueAmount: 500,
    daysPastDue: 18,
    preferredLanguage: 'en',
    status: 'recovered',
  },
  {
    id: 'pol-5',
    policyNumber: 'PRU-54780',
    holderName: 'Yaw Frimpong',
    city: 'Madina',
    product: 'Farewell Plan',
    monthlyPremium: 180,
    overdueAmount: 360,
    daysPastDue: 49,
    preferredLanguage: 'tw',
    status: 'overdue',
  },
]

export const EXTRA_CSV_POLICIES: PolicyRecord[] = [
  {
    id: 'pol-6',
    policyNumber: 'PRU-44910',
    holderName: 'Esi Koomson',
    city: 'Cape Coast',
    product: 'Edusave',
    monthlyPremium: 250,
    overdueAmount: 250,
    daysPastDue: 26,
    preferredLanguage: 'en',
    status: 'overdue',
  },
  {
    id: 'pol-7',
    policyNumber: 'PRU-39022',
    holderName: 'Ibrahim Alhassan',
    city: 'Tamale',
    product: 'Hospital Cash',
    monthlyPremium: 120,
    overdueAmount: 240,
    daysPastDue: 38,
    preferredLanguage: 'pidgin',
    status: 'overdue',
  },
]

export const PILOT_AB_CHART_DATA = [
  { week: 'W1', pruAI: 8, control: 4 },
  { week: 'W2', pruAI: 16, control: 7 },
  { week: 'W3', pruAI: 23, control: 10 },
  { week: 'W4', pruAI: 29, control: 12 },
  { week: 'W5', pruAI: 34, control: 15 },
  { week: 'W6', pruAI: 39, control: 17 },
]

export const PRODUCT_RULES = {
  'Farewell Plan': {
    multiplier: 120,
    waitingPeriod: '6 mos natural • Instant accidental',
    benefitLabel: 'Cover Benefit',
  },
  Edusave: {
    multiplier: 85,
    waitingPeriod: '3 mos life rider',
    benefitLabel: 'Projected Fund',
  },
  'Hospital Cash': {
    multiplier: 6,
    waitingPeriod: '30 days illness • Instant accidental',
    benefitLabel: 'Daily Admission Cash',
  },
} as const

export const INITIAL_VERIFICATIONS: AgentVerificationRecord[] = [
  {
    id: 'ver-1',
    agentName: 'Samuel Adjei',
    customerName: 'Maame Efua Danso',
    product: 'Farewell Plan',
    monthlyPremium: 200,
    language: 'tw',
    status: 'verified',
    timestamp: '10:14 AM',
  },
  {
    id: 'ver-2',
    agentName: 'Grace Appiah',
    customerName: 'Kojo Annan',
    product: 'Edusave',
    monthlyPremium: 300,
    language: 'en',
    status: 'verified',
    timestamp: '09:42 AM',
  },
]

export const INITIAL_CLAIMS: ClaimScenario[] = [
  {
    id: 'clm-1',
    claimRef: 'CLM-4419',
    claimantName: 'Daniel Owusu',
    policyNumber: 'PRU-67210',
    product: 'Hospital Cash',
    facility: 'Korle Bu Teaching Hospital',
    claimedAmount: 1200,
    extractedFields: [
      { label: 'Patient', value: 'Daniel Owusu' },
      { label: 'Ghana Card', value: 'GHA-719***402-8' },
      { label: 'Admission', value: '14 – 18 Nov (4 nights)' },
      { label: 'Payout', value: 'GHS 1,200' },
    ],
    ruleChecks: [
      { label: 'Policy Active', detail: '14 months paid', status: 'pass' },
      { label: 'Waiting Period', detail: 'Passed (14m > 30d)', status: 'pass' },
      { label: 'Document Check', detail: 'No edits or duplicates', status: 'pass' },
    ],
    verdict: 'approve',
    verdictLabel: 'Clean — Ready for MoMo Payout',
    fraudScore: 4,
    status: 'pending',
  },
  {
    id: 'clm-2',
    claimRef: 'CLM-4425',
    claimantName: 'Beatrice Agyemang',
    policyNumber: 'PRU-91804',
    product: 'Farewell Plan',
    facility: 'Komfo Anokye Hospital',
    claimedAmount: 18000,
    extractedFields: [
      { label: 'Insured', value: 'Kwadwo Agyemang' },
      { label: 'Cause', value: 'Natural Causes', flagged: true },
      { label: 'Active Term', value: '2 months', flagged: true },
      { label: 'Claimed', value: 'GHS 18,000' },
    ],
    ruleChecks: [
      { label: 'Policy Active', detail: '2 premiums paid', status: 'pass' },
      { label: 'Waiting Period', detail: 'Inside 6-month limit', status: 'fail' },
      { label: 'Document Check', detail: 'Valid certificate', status: 'pass' },
    ],
    verdict: 'rule_hold',
    verdictLabel: 'Hold — Waiting Period Not Met',
    fraudScore: 12,
    status: 'pending',
  },
  {
    id: 'clm-3',
    claimRef: 'CLM-4431',
    claimantName: 'Emmanuel Quartey',
    policyNumber: 'PRU-50399',
    product: 'Hospital Cash',
    facility: 'St. Jude Clinic, Kasoa',
    claimedAmount: 3600,
    extractedFields: [
      { label: 'Patient', value: 'Emmanuel Quartey' },
      { label: 'Dates', value: '02 – 14 Nov (Altered)', flagged: true },
      { label: 'Duplicate', value: 'Matches CLM-3812', flagged: true },
      { label: 'Claimed', value: 'GHS 3,600' },
    ],
    ruleChecks: [
      { label: 'Policy Active', detail: '9 months paid', status: 'pass' },
      { label: 'Waiting Period', detail: 'Passed', status: 'pass' },
      { label: 'Document Check', detail: 'Edited date & duplicate slip', status: 'fail' },
    ],
    verdict: 'fraud_flag',
    verdictLabel: 'Flagged — Altered Receipt (87%)',
    fraudScore: 87,
    status: 'pending',
  },
]

export function buildPersistencyOutreach(policy: PolicyRecord, lang: LanguageCode): ChatMessage {
  const firstName = policy.holderName.split(' ')[0]

  if (lang === 'tw') {
    return {
      id: `msg-${Date.now()}`,
      sender: 'ai',
      timestamp: 'Now',
      text: `Akwaaba ${firstName}, wo ${policy.product} (${policy.policyNumber}) ka GHS ${policy.overdueAmount} (${policy.daysPastDue}d). Tua wɔ MoMo so anaa bisa 30-day pause.`,
      voiceNote: {
        duration: '0:14',
        label: 'Twi Voice Note',
        transcript: `Akwaaba ${firstName}, Prudential Life Ghana. Wo ${policy.product} ka GHS ${policy.overdueAmount}. Mia MoMo link no na tua ntɛm.`,
      },
      actions: [
        {
          id: 'pay-momo',
          label: `Pay GHS ${policy.overdueAmount} via MoMo`,
          variant: 'momo',
          payload: `pay:${policy.id}`,
        },
        {
          id: 'holiday',
          label: '30-Day Pause',
          variant: 'secondary',
          payload: `holiday:${policy.id}`,
        },
      ],
    }
  }

  if (lang === 'pidgin') {
    return {
      id: `msg-${Date.now()}`,
      sender: 'ai',
      timestamp: 'Now',
      text: `Charlie ${firstName}, your ${policy.product} (${policy.policyNumber}) dey owe GHS ${policy.overdueAmount} (${policy.daysPastDue}d). Clear am quick on MoMo or take 30-day pause.`,
      voiceNote: {
        duration: '0:13',
        label: 'Pidgin Voice Note',
        transcript: `Charlie ${firstName}, Prudential Ghana here. Tap the MoMo link pay GHS ${policy.overdueAmount} so your cover no cut.`,
      },
      actions: [
        {
          id: 'pay-momo',
          label: `Pay GHS ${policy.overdueAmount} via MoMo`,
          variant: 'momo',
          payload: `pay:${policy.id}`,
        },
        {
          id: 'holiday',
          label: '30-Day Pause',
          variant: 'secondary',
          payload: `holiday:${policy.id}`,
        },
      ],
    }
  }

  return {
    id: `msg-${Date.now()}`,
    sender: 'ai',
    timestamp: 'Now',
    text: `Hi ${firstName}, your ${policy.product} (${policy.policyNumber}) is ${policy.daysPastDue} days overdue (GHS ${policy.overdueAmount}). Renew via MoMo or pause for 30 days.`,
    voiceNote: {
      duration: '0:12',
      label: 'English Voice Note',
      transcript: `Hi ${firstName}, reminder from Prudential Life Ghana. Renew your ${policy.product} for GHS ${policy.overdueAmount} via Mobile Money or request a 30-day pause.`,
    },
    actions: [
      {
        id: 'pay-momo',
        label: `Pay GHS ${policy.overdueAmount} via MoMo`,
        variant: 'momo',
        payload: `pay:${policy.id}`,
      },
      {
        id: 'holiday',
        label: '30-Day Pause',
        variant: 'secondary',
        payload: `holiday:${policy.id}`,
      },
    ],
  }
}

export function buildWelcomeCheckMessage(params: {
  verificationId: string
  customerName: string
  product: keyof typeof PRODUCT_RULES
  monthlyPremium: number
  coverAmount: number
  lang: LanguageCode
}): ChatMessage {
  const { verificationId, customerName, product, monthlyPremium, coverAmount, lang } = params
  const rule = PRODUCT_RULES[product]

  if (lang === 'tw') {
    return {
      id: `msg-${Date.now()}`,
      sender: 'ai',
      timestamp: 'Now',
      text: `Akwaaba ${customerName} — ${product}\n• GHS ${monthlyPremium}/mo\n• Cover: GHS ${coverAmount.toLocaleString()}\n• Waiting: ${rule.waitingPeriod}`,
      voiceNote: {
        duration: '0:16',
        label: 'Twi Summary',
        transcript: `Akwaaba ${customerName}. Wo ${product} yɛ GHS ${monthlyPremium} bosome biara. Mfasoɔ yɛ GHS ${coverAmount.toLocaleString()}. Mia confirm sɛ wote ase.`,
      },
      actions: [
        {
          id: 'verify-yes',
          label: 'Mepene So (Confirm)',
          variant: 'confirm',
          payload: `verify:${verificationId}`,
        },
      ],
    }
  }

  return {
    id: `msg-${Date.now()}`,
    sender: 'ai',
    timestamp: 'Now',
    text: `Welcome ${customerName} — ${product}\n• Premium: GHS ${monthlyPremium}/mo\n• ${rule.benefitLabel}: GHS ${coverAmount.toLocaleString()}\n• Waiting: ${rule.waitingPeriod}`,
    voiceNote: {
      duration: '0:15',
      label: `${LANGUAGE_LABELS[lang]} Summary`,
      transcript: `Welcome to Prudential Life Ghana, ${customerName}. Your ${product} is GHS ${monthlyPremium} per month with GHS ${coverAmount.toLocaleString()} cover. Tap confirm to activate.`,
    },
    actions: [
      {
        id: 'verify-yes',
        label: 'Confirm Policy Terms',
        variant: 'confirm',
        payload: `verify:${verificationId}`,
      },
    ],
  }
}

export function generateFreeTextReply(input: string, lang: LanguageCode): string {
  const lower = input.toLowerCase()

  if (lower.includes('stop') || lower.includes('opt out')) {
    return 'Unsubscribed per Ghana Data Protection Act (Act 843). Reply START anytime.'
  }
  if (lower.includes('wait') || lower.includes('twɛn')) {
    return 'Farewell Plan: 6 months natural death (instant accidental). Hospital Cash: 30 days illness.'
  }
  if (lower.includes('momo') || lower.includes('pay')) {
    return 'All payments go directly to Prudential Life Ghana (*713*PRU#).'
  }
  if (lower.includes('claim')) {
    return 'Send a photo of your Ghana Card and hospital slip here for fast verification.'
  }
  return lang === 'tw'
    ? 'Medaase! Mia MoMo button no anaa kyerɛw "Agent" ma yɛnfrɛ wo.'
    : 'Got it. Use the buttons above or type "Agent" to speak with Prudential support.'
}
