import { NextRequest, NextResponse } from 'next/server'
import { generateFreeTextReply } from '@/lib/pruai-data'
import {
  appendActivity,
  readPruAIState,
  writePruAIState,
} from '@/lib/pruai-store'
import {
  readWhatsAppConfig,
  saveWhatsAppConfig,
  sendWhatsAppMessage,
} from '@/lib/whatsapp-cloud'

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('hub.mode')
  const token = req.nextUrl.searchParams.get('hub.verify_token')
  const challenge = req.nextUrl.searchParams.get('hub.challenge')

  const cfg = await readWhatsAppConfig()

  if (mode === 'subscribe' && token === cfg.verifyToken && challenge) {
    return new NextResponse(challenge, { status: 200 })
  }

  return NextResponse.json({ error: 'Verification failed' }, { status: 403 })
}

function parseAction(buttonId: string): { type: string; targetId: string } {
  if (buttonId.includes('__')) {
    const idx = buttonId.indexOf('__')
    return { type: buttonId.slice(0, idx), targetId: buttonId.slice(idx + 2) }
  }
  if (buttonId.includes(':')) {
    const idx = buttonId.indexOf(':')
    return { type: buttonId.slice(0, idx), targetId: buttonId.slice(idx + 1) }
  }
  return { type: buttonId, targetId: '' }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const entry = body?.entry?.[0]
    const change = entry?.changes?.[0]
    const value = change?.value
    const incoming = value?.messages?.[0]

    if (!incoming) {
      return NextResponse.json({ received: true })
    }

    const from = String(incoming.from || '')
    const msgType = incoming.type
    let userText = ''
    let buttonId = ''

    if (msgType === 'text') {
      userText = String(incoming.text?.body || '').trim()
    } else if (msgType === 'interactive') {
      const reply =
        incoming.interactive?.button_reply || incoming.interactive?.list_reply
      buttonId = String(reply?.id || '')
      userText = String(reply?.title || buttonId)
    } else if (msgType === 'image') {
      userText = '[Uploaded Claim Photo via WhatsApp]'
    } else {
      userText = `[${msgType} message]`
    }

    const cfg = await readWhatsAppConfig()
    if (from && cfg.routeAllToTestPhone && cfg.testPhone !== from) {
      await saveWhatsAppConfig({ testPhone: from })
    }

    let state = await readPruAIState()
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })

    state = {
      ...state,
      liveMessages: [
        ...(state.liveMessages || []).slice(-29),
        {
          id: incoming.id || `wa-in-${Date.now()}`,
          direction: 'inbound',
          phone: from,
          text: userText,
          timestamp: nowTime,
        },
      ],
    }

    let replyText = ''
    let replyButtons: { id: string; title: string }[] | undefined
    const { type: actionType, targetId } = parseAction(buttonId)

    if (actionType === 'pay') {
      const pol =
        state.policies.find((p) => p.id === targetId) ||
        state.policies.find((p) => p.status !== 'recovered') ||
        state.policies[0]
      if (pol) {
        replyText = `MTN MoMo Direct — Prudential Life Ghana (*713*PRU#)\nPolicy: ${pol.policyNumber}\nAmount: GHS ${pol.overdueAmount}.00\n\nTap below to confirm your MoMo payment:`
        replyButtons = [
          {
            id: `confirm_pay__${pol.id}`,
            title: `Confirm GHS ${pol.overdueAmount}`,
          },
        ]
      }
    } else if (actionType === 'confirm_pay') {
      const pol =
        state.policies.find((p) => p.id === targetId) || state.policies[0]
      if (pol) {
        const ref = `MOMO-${Math.floor(100000 + Math.random() * 900000)}`
        state = {
          ...state,
          policies: state.policies.map((p) =>
            p.id === pol.id ? { ...p, status: 'recovered' } : p
          ),
        }
        state = appendActivity(
          state,
          'Persistency',
          `Live WhatsApp MoMo payment confirmed (${pol.policyNumber})`,
          ref
        )
        replyText =
          pol.preferredLanguage === 'tw'
            ? `Medaase ${pol.holderName.split(' ')[0]}! Official Prudential Receipt: GHS ${pol.overdueAmount}.00 (Ref: ${ref}). Wo policy ${pol.policyNumber} asan ayɛ ACTIVE.`
            : `Thank you ${pol.holderName.split(' ')[0]}! Official Prudential Receipt: GHS ${pol.overdueAmount}.00 received (Ref: ${ref}). Policy ${pol.policyNumber} is now ACTIVE.`
      }
    } else if (actionType === 'holiday') {
      const pol =
        state.policies.find((p) => p.id === targetId) || state.policies[0]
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
        replyText =
          pol.preferredLanguage === 'tw'
            ? `Yɛate wo ase. Yɛama wo 30-day pause wɔ ${pol.policyNumber} so. Wo cover da so yɛ adwuma.`
            : `Approved! Your ${pol.product} (${pol.policyNumber}) now has a 30-day payment pause. Your cover remains active.`
      }
    } else if (actionType === 'verify') {
      const ver =
        state.verifications.find((v) => v.id === targetId) ||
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
        replyText =
          ver.language === 'tw'
            ? 'Medaase! Wo policy confirmation awie. Akwaaba ba Prudential Life Ghana!'
            : 'Confirmed! Your Prudential Life Ghana policy terms have been verified. Welcome aboard.'
      }
    } else if (buttonId === 'test_ok') {
      replyText =
        'Awesome! Live 2-way sync is working. Click "Nudge" in your PruAI dashboard or tap Check My Policy below.'
      replyButtons = [{ id: 'menu_policy', title: 'Check My Policy' }]
    } else if (buttonId === 'help_momo') {
      replyText =
        'All renewals settle directly into Prudential Life Ghana’s official MoMo merchant account (*713*PRU#). PruAI never holds customer funds.'
    } else if (buttonId === 'menu_policy') {
      const pol =
        state.policies.find((p) => p.status !== 'recovered') ||
        state.policies[0]
      replyText = `Akwaaba ${pol.holderName.split(' ')[0]}!\nPolicy: ${pol.policyNumber} (${pol.product})\nStatus: ${
        pol.status === 'recovered'
          ? 'ACTIVE'
          : `${pol.daysPastDue}d overdue — GHS ${pol.overdueAmount}`
      }`
      replyButtons =
        pol.status === 'recovered'
          ? undefined
          : [
              { id: `pay__${pol.id}`, title: `Pay GHS ${pol.overdueAmount}` },
              { id: `holiday__${pol.id}`, title: '30-Day Pause' },
            ]
    } else if (buttonId === 'menu_waiting') {
      replyText =
        'Prudential Policy Waiting Periods:\n• Farewell Plan: 6 months natural death (instant accidental cover)\n• Hospital Cash: 30 days illness (instant accidental)\n• Edusave: 3 months life rider.'
    } else if (msgType === 'image') {
      state = appendActivity(
        state,
        'Claims',
        `Received claim document photo via WhatsApp from ${from}`,
        'WA-CLAIM-IMG'
      )
      replyText =
        'Document received by PruAI Claims Check. Our deterministic rules engine is verifying your Ghana Card and admission dates—a Prudential Claims Officer will update you shortly.'
    } else {
      const lower = userText.toLowerCase()
      if (lower.includes('stop')) {
        state = appendActivity(
          state,
          'Compliance',
          `Processed live WhatsApp STOP opt-out for ${from}`,
          'ACT-843'
        )
        replyText = generateFreeTextReply(userText, 'en')
      } else if (
        lower === 'hi' ||
        lower === 'hello' ||
        lower === 'hey' ||
        lower.includes('akwaaba') ||
        lower === 'menu' ||
        lower.includes('interested')
      ) {
        replyText =
          'Akwaaba! Welcome to Prudential Life Ghana (PruAI by Kirulabs). Tap an option below to test live:'
        replyButtons = [
          { id: 'menu_policy', title: 'Check My Policy' },
          { id: 'help_momo', title: 'How MoMo Works' },
          { id: 'menu_waiting', title: 'Waiting Periods' },
        ]
      } else {
        replyText = generateFreeTextReply(userText, 'en')
      }
    }

    if (replyText) {
      const sendRes = await sendWhatsAppMessage({
        to: from,
        text: replyText,
        buttons: replyButtons,
        config: cfg,
      })

      state = {
        ...state,
        liveMessages: [
          ...(state.liveMessages || []).slice(-29),
          {
            id: sendRes.messageId || `wa-reply-${Date.now()}`,
            direction: 'outbound',
            phone: from,
            text: sendRes.ok
              ? replyText
              : `[SEND ERROR: ${sendRes.error}] ${replyText}`,
            timestamp: nowTime,
            delivered: sendRes.ok,
          },
        ],
      }
    }

    await writePruAIState(state)
    return NextResponse.json({ received: true })
  } catch (err) {
    console.error('WhatsApp webhook error:', err)
    return NextResponse.json({ received: true })
  }
}
