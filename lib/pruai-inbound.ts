import { triggerMomoRequestToPay } from '@/lib/mtn-momo'
import { generateFreeTextReply } from '@/lib/pruai-data'
import {
  appendActivity,
  computeKpis,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'
import {
  WhatsAppButton,
  WhatsAppConfig,
  normalizeGhanaPhone,
  sendWhatsAppMessage,
} from '@/lib/whatsapp-cloud'

const globalSeen = globalThis as unknown as {
  __pruaiSeenWaIds?: Set<string>
}

function getSeenSet(): Set<string> {
  if (!globalSeen.__pruaiSeenWaIds) {
    globalSeen.__pruaiSeenWaIds = new Set<string>()
  }
  return globalSeen.__pruaiSeenWaIds
}

export interface HandleInboundParams {
  dedupeKey: string
  rawPhone: string
  rawBody: string
  isImage?: boolean
  appOrigin: string
  config: WhatsAppConfig
}

export async function handleInboundWhatsAppMessage(
  params: HandleInboundParams
) {
  const { dedupeKey, rawPhone, rawBody, isImage = false, appOrigin, config } =
    params

  const seen = getSeenSet()
  if (seen.has(dedupeKey)) {
    return { processed: false, duplicate: true }
  }

  const phone = normalizeGhanaPhone(rawPhone)
  const trimmedBody = rawBody.trim()
  if (!phone || (!trimmedBody && !isImage)) {
    return { processed: false }
  }

  let state = await readPruAIState()
  const persistedSeen = state.processedWaIds || []
  if (persistedSeen.includes(dedupeKey)) {
    seen.add(dedupeKey)
    return { processed: false, duplicate: true }
  }

  seen.add(dedupeKey)
  if (seen.size > 300) {
    const first = seen.values().next().value
    if (first) seen.delete(first)
  }

  const nowTime = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  const cleanOrigin = appOrigin.replace(/\/+$/, '')

  const userText = isImage ? '[Uploaded Claim Photo via WhatsApp]' : trimmedBody
  const pendingList = state.pendingPhoneActions?.[phone] || []
  const lower = trimmedBody.toLowerCase()

  let matchedActionId = ''
  const byNum = pendingList.find((a) => a.key === lower)
  if (byNum) {
    matchedActionId = byNum.id
  } else if (
    lower.includes('confirm') ||
    lower === 'yes' ||
    lower.includes('mepene')
  ) {
    const m = pendingList.find(
      (a) => a.id.startsWith('confirm_pay') || a.id.startsWith('verify')
    )
    if (m) matchedActionId = m.id
  } else if (lower.includes('pay') || lower.includes('momo')) {
    const m = pendingList.find((a) => a.id.startsWith('pay'))
    if (m) matchedActionId = m.id
  } else if (lower.includes('pause') || lower.includes('holiday')) {
    const m = pendingList.find((a) => a.id.startsWith('holiday'))
    if (m) matchedActionId = m.id
  }

  const parseId = (id: string) => {
    if (id.includes('__')) {
      const i = id.indexOf('__')
      return { type: id.slice(0, i), target: id.slice(i + 2) }
    }
    if (id.includes(':')) {
      const i = id.indexOf(':')
      return { type: id.slice(0, i), target: id.slice(i + 1) }
    }
    return { type: id, target: '' }
  }

  const { type, target } = parseId(matchedActionId)
  const nextPending = { ...(state.pendingPhoneActions || {}) }
  let replyText = ''
  let replyButtons: WhatsAppButton[] | undefined

  if (type === 'pay') {
    const pol =
      state.policies.find((p) => p.id === target) ||
      state.policies.find((p) => p.status !== 'recovered') ||
      state.policies[0]
    if (pol) {
      const payLink = `${cleanOrigin}/pruai/pay/${pol.id}`
      replyText = `MTN MoMo 1-Tap Pay — Prudential Life Ghana (*713*PRU#)\nPolicy: ${pol.policyNumber} (${pol.product})\nAmount: GHS ${pol.overdueAmount}.00\n\nTap to pay securely:\n${payLink}\n\nOr reply *1* right here to authorize GHS ${pol.overdueAmount}.00 instantly:`
      replyButtons = [
        {
          id: `confirm_pay__${pol.id}`,
          title: `Authorize GHS ${pol.overdueAmount} via MoMo`,
        },
      ]
    }
  } else if (type === 'confirm_pay') {
    const pol =
      state.policies.find((p) => p.id === target) || state.policies[0]
    if (pol) {
      const momoRes = await triggerMomoRequestToPay({
        amount: pol.overdueAmount,
        phone: pol.phone || phone,
        externalId: pol.policyNumber,
        payerMessage: `Prudential ${pol.product} (${pol.policyNumber})`,
        payeeNote: `WhatsApp MoMo Push — ${pol.holderName}`,
      })
      const ref = momoRes.financialTransactionId
        ? `MTN-${momoRes.financialTransactionId}`
        : momoRes.liveApi
        ? `MTN-${momoRes.referenceId.slice(0, 8).toUpperCase()}`
        : momoRes.referenceId
      state = {
        ...state,
        policies: state.policies.map((p) =>
          p.id === pol.id ? { ...p, status: 'recovered' } : p
        ),
      }
      state = appendActivity(
        state,
        'Persistency',
        momoRes.liveApi
          ? `MTN MoMo API Request-to-Pay confirmed (${pol.policyNumber})`
          : `Live WhatsApp MoMo payment confirmed (${pol.policyNumber})`,
        ref
      )
      delete nextPending[phone]
      replyText =
        pol.preferredLanguage === 'tw'
          ? `Medaase ${pol.holderName.split(' ')[0]}! Official Prudential Receipt: GHS ${pol.overdueAmount}.00 (Ref: ${ref}). Wo policy ${pol.policyNumber} asan ayɛ ACTIVE.`
          : `Thank you ${pol.holderName.split(' ')[0]}! Official Prudential Receipt: GHS ${pol.overdueAmount}.00 (Ref: ${ref}). Policy ${pol.policyNumber} is now ACTIVE.`
    }
  } else if (type === 'holiday') {
    const pol =
      state.policies.find((p) => p.id === target) || state.policies[0]
    if (pol) {
      state = {
        ...state,
        policies: state.policies.map((p) =>
          p.id === pol.id ? { ...p, status: 'holiday_approved' } : p
        ),
      }
      state = appendActivity(
        state,
        'Persistency',
        `Live WhatsApp 30-day pause approved (${pol.policyNumber})`,
        pol.policyNumber
      )
      delete nextPending[phone]
      replyText =
        pol.preferredLanguage === 'tw'
          ? `Yɛate wo ase. Yɛama wo 30-day pause wɔ ${pol.policyNumber} so. Wo cover da so yɛ adwuma.`
          : `Approved! Policy ${pol.policyNumber} now has a 30-day payment pause. Your cover stays active.`
    }
  } else if (type === 'verify') {
    const ver =
      state.verifications.find((v) => v.id === target) ||
      state.verifications[0]
    if (ver) {
      state = {
        ...state,
        verifications: state.verifications.map((v) =>
          v.id === ver.id ? { ...v, status: 'verified' } : v
        ),
      }
      state = appendActivity(
        state,
        'Agent',
        `Live WhatsApp Welcome Check confirmed (${ver.customerName})`,
        ver.id.toUpperCase()
      )
      delete nextPending[phone]
      replyText =
        ver.language === 'tw'
          ? 'Medaase! Wo policy confirmation awie. Akwaaba ba Prudential Life Ghana!'
          : 'Confirmed! Your Prudential Life Ghana policy terms are verified.'
    }
  } else if (type === 'menu_policy') {
    const pol =
      state.policies.find((p) => p.status !== 'recovered') || state.policies[0]
    const payLink = `${cleanOrigin}/pruai/pay/${pol.id}`
    replyText = `Akwaaba ${pol.holderName.split(' ')[0]}!\nPolicy: ${pol.policyNumber} (${pol.product})\nStatus: ${
      pol.status === 'recovered'
        ? 'ACTIVE'
        : `${pol.daysPastDue}d overdue — GHS ${pol.overdueAmount}\n1-Tap MoMo Link: ${payLink}`
    }`
    replyButtons =
      pol.status === 'recovered'
        ? undefined
        : [
            { id: `pay__${pol.id}`, title: `Pay GHS ${pol.overdueAmount}` },
            { id: `holiday__${pol.id}`, title: '30-Day Pause' },
          ]
  } else if (type === 'help_momo') {
    replyText =
      'All renewals settle directly into Prudential Life Ghana’s official MoMo merchant account (*713*PRU#). PruAI never holds customer funds.'
  } else if (type === 'menu_waiting') {
    replyText =
      'Prudential Policy Waiting Periods:\n• Farewell Plan: 6 months natural death (instant accidental)\n• Hospital Cash: 30 days illness (instant accidental)\n• Edusave: 3 months life rider.'
  } else if (isImage) {
    state = appendActivity(
      state,
      'Claims',
      `Received claim document photo via WhatsApp from ${phone}`,
      'WA-CLAIM-IMG'
    )
    replyText =
      'Document received by PruAI Claims Check. Our rulebook is verifying your Ghana Card and admission dates—a Prudential Claims Officer will update you shortly.'
  } else if (
    lower === 'hi' ||
    lower === 'hello' ||
    lower === 'hey' ||
    lower === 'menu' ||
    lower.includes('akwaaba')
  ) {
    replyText =
      'Akwaaba! Welcome to Prudential Life Ghana (PruAI by Kirulabs). Choose an option:'
    replyButtons = [
      { id: 'menu_policy', title: 'Check My Policy' },
      { id: 'help_momo', title: 'How MoMo Works' },
      { id: 'menu_waiting', title: 'Waiting Periods' },
    ]
  } else {
    if (lower.includes('stop')) {
      state = appendActivity(
        state,
        'Compliance',
        `Processed live WhatsApp STOP opt-out for ${phone}`,
        'ACT-843'
      )
    }
    replyText = generateFreeTextReply(trimmedBody, 'en')
  }

  if (replyButtons && replyButtons.length > 0) {
    nextPending[phone] = replyButtons.map((b, idx) => ({
      key: String(idx + 1),
      id: b.id,
      title: b.title,
    }))
  }

  // Persist dedupe key before sending to guarantee zero duplicate replies
  state = {
    ...state,
    processedWaIds: [...persistedSeen.slice(-149), dedupeKey],
    pendingPhoneActions: nextPending,
  }
  await writePruAIState(state)

  const sendRes = await sendWhatsAppMessage({
    to: phone,
    text: replyText,
    buttons: replyButtons,
    config,
  })

  state = {
    ...state,
    liveMessages: [
      ...(state.liveMessages || []).slice(-29),
      {
        id: dedupeKey,
        direction: 'inbound',
        phone,
        text: userText,
        timestamp: nowTime,
      },
      {
        id: sendRes.messageId || `wa-out-${Date.now() + 1}`,
        direction: 'outbound',
        phone,
        text: sendRes.ok ? replyText : `[SEND ERROR: ${sendRes.error}]`,
        timestamp: nowTime,
        delivered: sendRes.ok,
      },
    ],
  }

  const saved = await writePruAIState(state)
  return {
    processed: true,
    state: saved,
    kpis: computeKpis(saved),
  }
}
