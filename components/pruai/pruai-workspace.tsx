'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Download, MessageCircle, RefreshCcw, X } from 'lucide-react'
import {
  AgentVerificationRecord,
  ChatAction,
  ChatMessage,
  ClaimScenario,
  INITIAL_CLAIMS,
  INITIAL_POLICIES,
  INITIAL_VERIFICATIONS,
  LanguageCode,
  PRODUCT_RULES,
  PolicyRecord,
  buildPersistencyOutreach,
  buildWelcomeCheckMessage,
} from '@/lib/pruai-data'
import { PersistencyTab } from './persistency-tab'
import { AgentCopilotTab } from './agent-copilot-tab'
import { ClaimsVerifierTab } from './claims-verifier-tab'
import { WhatsAppSimulator } from './whatsapp-simulator'
import { WhatsAppConnectModal } from './whatsapp-connect-modal'
import { MomoConnectModal } from './momo-connect-modal'

type ActiveTab = 'persistency' | 'agent' | 'claims'

export function PruAIWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('persistency')
  const [policies, setPolicies] = useState<PolicyRecord[]>(INITIAL_POLICIES)
  const [csvImported, setCsvImported] = useState(false)
  const [verifications, setVerifications] = useState<AgentVerificationRecord[]>(
    INITIAL_VERIFICATIONS
  )
  const [claims, setClaims] = useState<ClaimScenario[]>(INITIAL_CLAIMS)
  const [selectedClaimId, setSelectedClaimId] = useState<string>(
    INITIAL_CLAIMS[0].id
  )
  const [liveIntegrations, setLiveIntegrations] = useState({
    geminiLive: false,
    abenaVoiceLive: false,
    whatsappLive: false,
    whatsappProvider: 'baileys' as 'baileys' | 'greenapi' | 'meta',
    whatsappTestPhone: '233547601618',
    momoLive: false,
    momoEnv: 'sandbox' as 'sandbox' | 'mtnghana',
  })
  const [liveFeed, setLiveFeed] = useState<
    {
      id: string
      direction: 'outbound' | 'inbound'
      phone: string
      text: string
      timestamp: string
      delivered?: boolean
    }[]
  >([])
  const [chatMode, setChatMode] = useState<'simulator' | 'live'>('simulator')
  const [waNotice, setWaNotice] = useState<string | null>(null)

  const [language, setLanguage] = useState<LanguageCode>(
    INITIAL_POLICIES[0].preferredLanguage
  )
  const [activePolicyId, setActivePolicyId] = useState<string | null>(
    INITIAL_POLICIES[0].id
  )
  const [activeContactName, setActiveContactName] = useState<string>(
    INITIAL_POLICIES[0].holderName
  )
  const [activeContactSubtitle, setActiveContactSubtitle] = useState<string>(
    INITIAL_POLICIES[0].policyNumber
  )
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    buildPersistencyOutreach(
      INITIAL_POLICIES[0],
      INITIAL_POLICIES[0].preferredLanguage
    ),
  ])
  const [pendingMomoPayment, setPendingMomoPayment] = useState<{
    policyId: string
    policyNumber: string
    holderName: string
    amount: number
  } | null>(null)
  const [showPilotModal, setShowPilotModal] = useState(false)
  const [showWaModal, setShowWaModal] = useState(false)
  const [showMomoModal, setShowMomoModal] = useState(false)

  const syncFromServer = async () => {
    try {
      const res = await fetch('/api/pruai/state')
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data.policies)) setPolicies(data.policies)
      if (Array.isArray(data.verifications)) setVerifications(data.verifications)
      if (Array.isArray(data.claims)) setClaims(data.claims)
      if (Array.isArray(data.liveMessages)) setLiveFeed(data.liveMessages)
      if (typeof data.csvImported === 'boolean') setCsvImported(data.csvImported)
      if (data.integrations) {
        const prov =
          data.integrations.whatsappProvider === 'meta'
            ? 'meta'
            : data.integrations.whatsappProvider === 'baileys'
            ? 'baileys'
            : 'greenapi'
        setLiveIntegrations({
          geminiLive: Boolean(data.integrations.geminiLive),
          abenaVoiceLive: Boolean(data.integrations.abenaVoiceLive),
          whatsappLive: Boolean(data.integrations.whatsappLive),
          whatsappProvider: prov,
          whatsappTestPhone:
            data.integrations.whatsappTestPhone || '233547601618',
          momoLive: Boolean(data.integrations.momoLive),
          momoEnv:
            data.integrations.momoEnv === 'mtnghana' ? 'mtnghana' : 'sandbox',
        })
      }
    } catch {}
  }

  useEffect(() => {
    syncFromServer()
  }, [])

  useEffect(() => {
    if (!liveIntegrations.whatsappLive) return
    let cancelled = false
    let timerId: ReturnType<typeof setTimeout> | null = null

    const tick = async () => {
      if (cancelled) return
      if (liveIntegrations.whatsappProvider === 'greenapi') {
        try {
          await fetch('/api/pruai/whatsapp/poll', { method: 'POST' })
        } catch {}
      }
      if (!cancelled) {
        await syncFromServer()
      }
      if (!cancelled) {
        timerId = setTimeout(tick, 2500)
      }
    }

    timerId = setTimeout(tick, 2500)
    return () => {
      cancelled = true
      if (timerId) clearTimeout(timerId)
    }
  }, [liveIntegrations.whatsappLive, liveIntegrations.whatsappProvider])

  const sendRealWhatsAppIfEnabled = async (params: {
    text: string
    buttons?: { id: string; title: string }[]
    to?: string
    ref?: string
  }) => {
    if (!liveIntegrations.whatsappLive) return
    try {
      const res = await fetch('/api/pruai/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })
      const data = await res.json()
      if (data.ok) {
        setWaNotice(`Delivered to WhatsApp (${data.to})`)
        setTimeout(() => setWaNotice(null), 4000)
      } else if (data.error) {
        setWaNotice(`WhatsApp error: ${data.error}`)
      }
    } catch {}
  }

  const applyServerState = (state: {
    policies?: PolicyRecord[]
    verifications?: AgentVerificationRecord[]
    claims?: ClaimScenario[]
    csvImported?: boolean
  }) => {
    if (state.policies) setPolicies(state.policies)
    if (state.verifications) setVerifications(state.verifications)
    if (state.claims) setClaims(state.claims)
    if (typeof state.csvImported === 'boolean') setCsvImported(state.csvImported)
  }

  const kpis = useMemo(() => {
    const recoveredCount = policies.filter(
      (p) => p.status === 'recovered' || p.status === 'holiday_approved'
    ).length
    const addedAPE = policies
      .filter((p) => p.status === 'recovered' || p.status === 'holiday_approved')
      .reduce((sum, p) => sum + p.monthlyPremium * 12, 0)

    const verifiedCount = verifications.filter(
      (v) => v.status === 'verified'
    ).length
    const verifiedPct =
      verifications.length > 0
        ? Math.round((verifiedCount / verifications.length) * 100)
        : 100

    const blockedGHS = claims
      .filter(
        (c) =>
          (c.verdict === 'fraud_flag' || c.verdict === 'rule_hold') &&
          (c.status === 'audited' || c.status === 'escalated')
      )
      .reduce((sum, c) => sum + c.claimedAmount, 0)

    return {
      recoveredAPE: 120000 + addedAPE,
      persistencyLift: (10.2 + recoveredCount * 1.1).toFixed(1),
      verifiedPct,
      blockedGHS: 14400 + blockedGHS,
    }
  }, [policies, verifications, claims])

  const handleImportSampleCsv = async () => {
    const res = await fetch('/api/pruai/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'sample_csv' }),
    })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
  }

  const handleUploadCsvFile = async (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch('/api/pruai/policies', {
      method: 'POST',
      body: formData,
    })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
  }

  const handleAddPolicy = async (policy: {
    holderName: string
    phone?: string
    product: PolicyRecord['product']
    monthlyPremium: number
    overdueAmount: number
    daysPastDue: number
    preferredLanguage: LanguageCode
    city: string
  }) => {
    const res = await fetch('/api/pruai/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(policy),
    })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
  }

  const handleResetPolicy = async (policy: PolicyRecord) => {
    const res = await fetch(`/api/pruai/policies/${policy.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'overdue',
        note: `Reset ${policy.policyNumber} to Overdue`,
      }),
    })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
  }

  const handleRefreshNudges = async () => {
    const res = await fetch('/api/pruai/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'refresh_nudges' }),
    })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
      const first = data.state?.policies?.[0]
      if (first) {
        setActivePolicyId(first.id)
        setActiveContactName(first.holderName)
        setActiveContactSubtitle(first.policyNumber)
        setLanguage(first.preferredLanguage)
        setMessages([buildPersistencyOutreach(first, first.preferredLanguage)])
      }
    }
  }

  const handleTriggerOutreach = async (policy: PolicyRecord) => {
    setActivePolicyId(policy.id)
    setLanguage(policy.preferredLanguage)
    setActiveContactName(policy.holderName)
    setActiveContactSubtitle(policy.policyNumber)
    setPendingMomoPayment(null)

    const outreach = buildPersistencyOutreach(policy, policy.preferredLanguage)
    setMessages([outreach])

    if (policy.status === 'overdue') {
      const res = await fetch(`/api/pruai/policies/${policy.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'contacted',
          note: `WhatsApp nudge sent (${policy.preferredLanguage.toUpperCase()})`,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        applyServerState(data.state)
      }
    }

    const origin =
      typeof window !== 'undefined' ? window.location.origin : ''
    const payUrl = origin ? `${origin}/pruai/pay/${policy.id}` : ''

    await sendRealWhatsAppIfEnabled({
      text: payUrl
        ? `${outreach.text}\n\n1-Tap MoMo Link: ${payUrl}`
        : outreach.text,
      to: policy.phone,
      ref: policy.policyNumber,
      buttons: [
        { id: `pay__${policy.id}`, title: `Pay GHS ${policy.overdueAmount}` },
        { id: `holiday__${policy.id}`, title: '30-Day Pause' },
      ],
    })
  }

  const handleLanguageChange = (newLang: LanguageCode) => {
    setLanguage(newLang)
    const activePolicy = policies.find((p) => p.id === activePolicyId)
    if (
      activeTab === 'persistency' &&
      activePolicy &&
      activePolicy.status !== 'recovered'
    ) {
      setMessages([buildPersistencyOutreach(activePolicy, newLang)])
    }
  }

  const handleSendWelcomeCheck = async (params: {
    customerName: string
    agentName: string
    product: keyof typeof PRODUCT_RULES
    monthlyPremium: number
    coverAmount: number
    language: LanguageCode
  }) => {
    const res = await fetch('/api/pruai/verifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    if (!res.ok) return
    const data = await res.json()
    applyServerState(data.state)

    setLanguage(params.language)
    setActiveContactName(params.customerName)
    setActiveContactSubtitle(params.product)
    setPendingMomoPayment(null)

    const welcomeMsg = buildWelcomeCheckMessage({
      verificationId: data.verification.id,
      customerName: params.customerName,
      product: params.product,
      monthlyPremium: params.monthlyPremium,
      coverAmount: data.coverAmount,
      lang: params.language,
    })
    setMessages([welcomeMsg])

    await sendRealWhatsAppIfEnabled({
      text: welcomeMsg.text,
      ref: data.verification.id.toUpperCase(),
      buttons: [
        {
          id: `verify__${data.verification.id}`,
          title: params.language === 'tw' ? 'Mepene So' : 'Confirm Terms',
        },
      ],
    })
  }

  const handleActionClick = async (action: ChatAction) => {
    const [type, targetId] = action.payload.split(':')

    if (type === 'pay') {
      const policy = policies.find((p) => p.id === targetId)
      if (!policy) return
      setPendingMomoPayment({
        policyId: policy.id,
        policyNumber: policy.policyNumber,
        holderName: policy.holderName,
        amount: policy.overdueAmount,
      })
      return
    }

    if (type === 'holiday') {
      const policy = policies.find((p) => p.id === targetId)
      if (!policy) return

      const res = await fetch(`/api/pruai/policies/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'holiday_approved',
          note: '30-day pause approved via WhatsApp',
        }),
      })
      if (res.ok) {
        const data = await res.json()
        applyServerState(data.state)
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `cust-${Date.now()}`,
          sender: 'customer',
          text: action.label,
          timestamp: 'Now',
        },
        {
          id: `ai-hol-${Date.now() + 1}`,
          sender: 'ai',
          timestamp: 'Now',
          text:
            language === 'tw'
              ? `Yɛama wo 30-day pause wɔ ${policy.policyNumber} so. Wo cover da so yɛ adwuma.`
              : `Approved. Policy ${policy.policyNumber} is paused for 30 days—your cover stays active.`,
        },
      ])
      return
    }

    if (type === 'verify') {
      const res = await fetch(`/api/pruai/verifications/${targetId}`, {
        method: 'PATCH',
      })
      if (res.ok) {
        const data = await res.json()
        applyServerState(data.state)
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `cust-ver-${Date.now()}`,
          sender: 'customer',
          text: action.label,
          timestamp: 'Now',
        },
        {
          id: `ai-ver-${Date.now() + 1}`,
          sender: 'ai',
          timestamp: 'Now',
          text:
            language === 'tw'
              ? 'Medaase! Wo policy confirmation awie. Akwaaba!'
              : 'Confirmed. Welcome to Prudential Life Ghana.',
        },
      ])
    }
  }

  const handleConfirmMomo = async () => {
    if (!pendingMomoPayment) return
    const { policyId, policyNumber, holderName, amount } = pendingMomoPayment

    const res = await fetch(`/api/pruai/policies/${policyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'recovered',
        note: `Paid GHS ${amount} via MoMo`,
      }),
    })

    let ref = `MOMO-${Math.floor(100000 + Math.random() * 900000)}`
    if (res.ok) {
      const data = await res.json()
      ref = data.reference || ref
      applyServerState(data.state)
    }

    const receiptText =
      language === 'tw'
        ? `Medaase ${holderName.split(' ')[0]}! Wo policy ${policyNumber} asan ayɛ active. Receipt: GHS ${amount}.00 (Ref: ${ref}).`
        : `Thank you ${holderName.split(' ')[0]}. Policy ${policyNumber} is now active. Receipt: GHS ${amount}.00 (Ref: ${ref}).`

    setMessages((prev) => [
      ...prev,
      {
        id: `cust-pay-${Date.now()}`,
        sender: 'customer',
        text: `Paid GHS ${amount}`,
        timestamp: 'Now',
      },
      {
        id: `ai-pay-${Date.now() + 1}`,
        sender: 'ai',
        timestamp: 'Now',
        text:
          language === 'tw'
            ? `Medaase ${holderName.split(' ')[0]}! Wo policy ${policyNumber} asan ayɛ active.`
            : `Thank you ${holderName.split(' ')[0]}. Policy ${policyNumber} is now active.`,
        receipt: {
          title: 'Prudential Receipt',
          amount: `GHS ${amount}.00`,
          reference: ref,
        },
      },
    ])

    await sendRealWhatsAppIfEnabled({ text: receiptText, ref })
    setPendingMomoPayment(null)
  }

  const handleSendFreeText = async (text: string) => {
    if (chatMode === 'live' && liveIntegrations.whatsappLive) {
      const res = await fetch('/api/pruai/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, ref: 'LIVE-CHAT' }),
      })
      const data = await res.json()
      if (data.ok) {
        setWaNotice(`Sent to WhatsApp (${data.to})`)
        setTimeout(() => setWaNotice(null), 3500)
        await syncFromServer()
      } else {
        setWaNotice(`WhatsApp send failed: ${data.error}`)
      }
      return
    }

    setMessages((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, sender: 'customer', text, timestamp: 'Now' },
    ])

    const res = await fetch('/api/pruai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        language,
        contactName: activeContactName,
      }),
    })

    if (!res.ok) return
    const data = await res.json()

    if (data.optedOut && activePolicyId) {
      const patchRes = await fetch(`/api/pruai/policies/${activePolicyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'opted_out',
          note: 'Act 843 STOP opt-out via WhatsApp',
        }),
      })
      if (patchRes.ok) {
        const patchData = await patchRes.json()
        applyServerState(patchData.state)
      }
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now() + 1}`,
        sender: 'ai',
        text: data.reply,
        timestamp: 'Now',
      },
    ])
  }

  const handleRunClaimAudit = async (id: string, file?: File) => {
    let res: Response
    if (file) {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('claimId', id)
      res = await fetch('/api/pruai/claims/audit', {
        method: 'POST',
        body: formData,
      })
    } else {
      res = await fetch('/api/pruai/claims/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimId: id }),
      })
    }
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
  }

  const handleApproveClaimPayout = async (claim: ClaimScenario) => {
    const res = await fetch(`/api/pruai/claims/${claim.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'paid' }),
    })
    let ref = `PRU-${Math.floor(10000 + Math.random() * 90000)}`
    if (res.ok) {
      const data = await res.json()
      ref = data.reference || ref
      applyServerState(data.state)
    }

    setActiveContactName(claim.claimantName)
    setActiveContactSubtitle(claim.claimRef)
    setLanguage('en')
    setPendingMomoPayment(null)

    const payoutText = `Hi ${claim.claimantName}, your ${claim.product} claim (${claim.claimRef}) has been approved and GHS ${claim.claimedAmount.toLocaleString()}.00 has been sent to your MoMo wallet (Ref: ${ref}).`

    setMessages([
      {
        id: `ai-clm-${Date.now()}`,
        sender: 'ai',
        timestamp: 'Now',
        text: `Hi ${claim.claimantName}, your ${claim.product} claim (${claim.claimRef}) has been approved and sent to your MoMo wallet.`,
        receipt: {
          title: 'Claim Payout Sent',
          amount: `GHS ${claim.claimedAmount.toLocaleString()}.00`,
          reference: ref,
        },
      },
    ])

    await sendRealWhatsAppIfEnabled({ text: payoutText, ref })
  }

  const handleEscalateClaim = async (claim: ClaimScenario) => {
    const res = await fetch(`/api/pruai/claims/${claim.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'escalated' }),
    })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
  }

  const handleReset = async () => {
    const res = await fetch('/api/pruai/reset', { method: 'POST' })
    if (res.ok) {
      const data = await res.json()
      applyServerState(data.state)
    }
    setSelectedClaimId(INITIAL_CLAIMS[0].id)
    setActiveTab('persistency')
    setActivePolicyId(INITIAL_POLICIES[0].id)
    setActiveContactName(INITIAL_POLICIES[0].holderName)
    setActiveContactSubtitle(INITIAL_POLICIES[0].policyNumber)
    setLanguage('tw')
    setPendingMomoPayment(null)
    setMessages([buildPersistencyOutreach(INITIAL_POLICIES[0], 'tw')])
  }

  const latestAiText =
    [...messages].reverse().find((m) => m.sender === 'ai')?.text || ''
  const waMeHref = `https://wa.me/${liveIntegrations.whatsappTestPhone}?text=${encodeURIComponent(
    latestAiText
  )}`

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-neutral-400 hover:text-neutral-900 transition"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2.5">
              <img
                src="/pru-logo.png"
                alt="PruAI"
                className="h-8 w-8 rounded-lg object-contain"
              />
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-semibold tracking-tight text-neutral-950">
                  PruAI
                </span>
                <span className="text-xs font-medium text-neutral-400">
                  by Kirulabs
                </span>
              </div>
              <img
                src="/kirulabs-logo.png"
                alt="Kirulabs"
                className="h-4 w-4 object-contain opacity-80"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowWaModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                liveIntegrations.whatsappLive
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/80'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveIntegrations.whatsappLive
                    ? 'bg-emerald-500'
                    : 'bg-neutral-300'
                }`}
              />
              <MessageCircle className="h-3.5 w-3.5" />
              <span>
                {liveIntegrations.whatsappLive ? 'WhatsApp' : 'Connect WA'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowMomoModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                liveIntegrations.momoLive
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100/80'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveIntegrations.momoLive ? 'bg-amber-400' : 'bg-neutral-300'
                }`}
              />
              <span>
                {liveIntegrations.momoLive
                  ? liveIntegrations.momoEnv === 'mtnghana'
                    ? 'MoMo Live'
                    : 'MoMo'
                  : 'Connect MoMo'}
              </span>
            </button>

            <span className="mx-1 hidden h-4 w-px bg-neutral-200 sm:inline-block" />

            <a
              href="/api/pruai/export?type=report"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </a>
            <button
              type="button"
              onClick={() => setShowPilotModal(true)}
              className="hidden sm:inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 transition cursor-pointer"
            >
              Pilot Plan
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 transition cursor-pointer"
              title="Reset demo state"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {waNotice && (
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs text-neutral-700">
            <span>{waNotice}</span>
            <button
              type="button"
              onClick={() => setWaNotice(null)}
              className="text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <section className="grid grid-cols-2 divide-y divide-neutral-200/80 sm:grid-cols-4 sm:divide-y-0 sm:divide-x rounded-2xl border border-neutral-200/90 bg-white shadow-2xs overflow-hidden">
          <div className="px-5 py-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              Recovered APE
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
              GHS {kpis.recoveredAPE.toLocaleString()}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              Persistency Lift
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-emerald-700">
              +{kpis.persistencyLift}%
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              Verified Sales
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
              {kpis.verifiedPct}%
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              Leakage Blocked
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
              GHS {kpis.blockedGHS.toLocaleString()}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-6 border-b border-neutral-200">
              {(
                [
                  { id: 'persistency', label: 'Persistency' },
                  { id: 'agent', label: 'Agent Copilot' },
                  { id: 'claims', label: 'Claims' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-2.5 text-sm font-medium border-b-2 transition -mb-px cursor-pointer ${
                    activeTab === tab.id
                      ? 'border-[#ED1B2E] text-neutral-950'
                      : 'border-transparent text-neutral-500 hover:text-neutral-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'persistency' && (
              <PersistencyTab
                policies={policies}
                csvImported={csvImported}
                onImportSampleCsv={handleImportSampleCsv}
                onUploadCsvFile={handleUploadCsvFile}
                onAddPolicy={handleAddPolicy}
                onTriggerOutreach={handleTriggerOutreach}
                onResetPolicy={handleResetPolicy}
                onRefreshNudges={handleRefreshNudges}
                activePolicyId={activePolicyId}
              />
            )}

            {activeTab === 'agent' && (
              <AgentCopilotTab
                verifications={verifications}
                onSendWelcomeCheck={handleSendWelcomeCheck}
              />
            )}

            {activeTab === 'claims' && (
              <ClaimsVerifierTab
                claims={claims}
                selectedClaimId={selectedClaimId}
                onSelectClaim={setSelectedClaimId}
                onRunAudit={handleRunClaimAudit}
                onApprovePayout={handleApproveClaimPayout}
                onEscalateClaim={handleEscalateClaim}
              />
            )}

            <p className="text-[11px] text-neutral-400">
              Prudential Life Ghana • Act 843 &amp; NIC Act 1061 •{' '}
              {liveIntegrations.whatsappLive
                ? `WhatsApp Live (${liveIntegrations.whatsappTestPhone})`
                : 'Sandbox Mode'}{' '}
              • Built by Kirulabs
            </p>
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-20 lg:pt-[52px]">
            <WhatsAppSimulator
              activeContactName={
                chatMode === 'live'
                  ? `+${liveIntegrations.whatsappTestPhone}`
                  : activeContactName
              }
              activeContactSubtitle={
                chatMode === 'live'
                  ? 'Live WhatsApp Inbox'
                  : activeContactSubtitle
              }
              language={language}
              onLanguageChange={handleLanguageChange}
              messages={
                chatMode === 'live'
                  ? liveFeed.map((m) => ({
                      id: m.id,
                      sender: m.direction === 'inbound' ? 'customer' : 'ai',
                      text: m.text,
                      timestamp: m.timestamp,
                    }))
                  : messages
              }
              onActionClick={handleActionClick}
              onSendFreeText={handleSendFreeText}
              pendingMomoPayment={pendingMomoPayment}
              onConfirmMomo={handleConfirmMomo}
              onCancelMomo={() => setPendingMomoPayment(null)}
              whatsappLive={liveIntegrations.whatsappLive}
              chatMode={chatMode}
              onChatModeChange={setChatMode}
              livePhoneSuffix={liveIntegrations.whatsappTestPhone.slice(-4)}
              momoPayHref={`/pruai/pay/${activePolicyId || policies[0]?.id || 'pol-selasi'}`}
              waMeHref={waMeHref}
            />
          </div>
        </div>
      </main>

      <WhatsAppConnectModal
        open={showWaModal}
        onClose={() => setShowWaModal(false)}
        onStatusChange={(configured, testPhone, provider) =>
          setLiveIntegrations((prev) => ({
            ...prev,
            whatsappLive: configured,
            whatsappTestPhone: testPhone,
            whatsappProvider: provider,
          }))
        }
      />

      <MomoConnectModal
        open={showMomoModal}
        onClose={() => setShowMomoModal(false)}
        onStatusChange={(configured, env) =>
          setLiveIntegrations((prev) => ({
            ...prev,
            momoLive: configured,
            momoEnv: env,
          }))
        }
      />

      {showPilotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pru-logo.png"
                  alt="PruAI"
                  className="h-7 w-7 object-contain"
                />
                <h2 className="text-base font-semibold text-neutral-950">
                  60-Day Pilot Plan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPilotModal(false)}
                className="text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-neutral-600 leading-relaxed">
              <p>
                <strong className="text-neutral-900">No IT integration:</strong>{' '}
                Start with a CSV export of 500 overdue policies compared against
                500 control policies.
              </p>
              <p>
                <strong className="text-neutral-900">Direct MoMo pay:</strong>{' '}
                All renewals go straight into Prudential&apos;s official MoMo
                merchant account.
              </p>
              <p>
                <strong className="text-neutral-900">Pilot Pricing:</strong> GHS
                20,000 setup + 7% of extra recovered premiums, or GHS 45,000
                flat credited to Year 1.
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowPilotModal(false)}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
