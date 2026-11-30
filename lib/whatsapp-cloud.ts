import { promises as fs } from 'fs'
import path from 'path'
import { isBaileysConnected, sendBaileysMessage } from '@/lib/baileys-service'

export type WhatsAppProvider = 'baileys' | 'greenapi' | 'meta'

export interface WhatsAppConfig {
  provider: WhatsAppProvider
  greenApiUrl: string
  greenIdInstance: string
  greenApiToken: string
  phoneNumberId: string
  accessToken: string
  verifyToken: string
  testPhone: string
  routeAllToTestPhone: boolean
}

const DATA_DIR = path.join(process.cwd(), '.data')
const WA_CONFIG_FILE = path.join(DATA_DIR, 'pruai-whatsapp.json')
const GRAPH_VERSION = 'v25.0'

export function normalizeGhanaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('233') && digits.length >= 12) return digits
  if (digits.startsWith('0') && digits.length === 10) {
    return `233${digits.slice(1)}`
  }
  return digits
}

function cleanBaseUrl(url: string, idInstance?: string): string {
  const prefix =
    idInstance && /^\d{4,}/.test(idInstance.trim())
      ? idInstance.trim().slice(0, 4)
      : ''
  const trimmed = url.trim().replace(/\/+$/, '')
  if (!trimmed) {
    return prefix
      ? `https://${prefix}.api.greenapi.com`
      : 'https://7103.api.greenapi.com'
  }
  const normalized =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`
  if (prefix && /^https:\/\/\d{4}\.api\.green-?api\.com$/i.test(normalized)) {
    return `https://${prefix}.api.greenapi.com`
  }
  return normalized
}

export async function readWhatsAppConfig(): Promise<WhatsAppConfig> {
  const envDefaults: WhatsAppConfig = {
    provider: 'greenapi',
    greenApiUrl: process.env.GREEN_API_URL || 'https://7103.api.greenapi.com',
    greenIdInstance: process.env.GREEN_ID_INSTANCE || '',
    greenApiToken: process.env.GREEN_API_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    accessToken: process.env.WHATSAPP_TOKEN || '',
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'pruai_verify_2026',
    testPhone: process.env.WHATSAPP_TEST_PHONE || '233547601618',
    routeAllToTestPhone: true,
  }

  try {
    const raw = await fs.readFile(WA_CONFIG_FILE, 'utf-8')
    const saved = JSON.parse(raw) as Partial<WhatsAppConfig>
    const validProvider: WhatsAppProvider =
      saved.provider === 'meta'
        ? 'meta'
        : saved.provider === 'baileys'
        ? 'baileys'
        : 'greenapi'
    return {
      provider: validProvider,
      greenApiUrl: saved.greenApiUrl || envDefaults.greenApiUrl,
      greenIdInstance: saved.greenIdInstance || envDefaults.greenIdInstance,
      greenApiToken: saved.greenApiToken || envDefaults.greenApiToken,
      phoneNumberId: saved.phoneNumberId || envDefaults.phoneNumberId,
      accessToken: saved.accessToken || envDefaults.accessToken,
      verifyToken: saved.verifyToken || envDefaults.verifyToken,
      testPhone: saved.testPhone || envDefaults.testPhone,
      routeAllToTestPhone:
        typeof saved.routeAllToTestPhone === 'boolean'
          ? saved.routeAllToTestPhone
          : true,
    }
  } catch {
    return envDefaults
  }
}

export async function saveWhatsAppConfig(
  patch: Partial<WhatsAppConfig>
): Promise<WhatsAppConfig> {
  const current = await readWhatsAppConfig()
  const resolvedId =
    patch.greenIdInstance !== undefined
      ? patch.greenIdInstance.trim()
      : current.greenIdInstance
  const next: WhatsAppConfig = {
    provider:
      patch.provider === 'meta' ||
      patch.provider === 'greenapi' ||
      patch.provider === 'baileys'
        ? patch.provider
        : current.provider,
    greenApiUrl:
      patch.greenApiUrl !== undefined && patch.greenApiUrl.trim() !== ''
        ? cleanBaseUrl(patch.greenApiUrl, resolvedId)
        : cleanBaseUrl(current.greenApiUrl, resolvedId),
    greenIdInstance: resolvedId,
    greenApiToken:
      patch.greenApiToken !== undefined && patch.greenApiToken.trim() !== ''
        ? patch.greenApiToken.trim()
        : current.greenApiToken,
    phoneNumberId:
      patch.phoneNumberId !== undefined
        ? patch.phoneNumberId.trim()
        : current.phoneNumberId,
    accessToken:
      patch.accessToken !== undefined && patch.accessToken.trim() !== ''
        ? patch.accessToken.trim()
        : current.accessToken,
    verifyToken:
      patch.verifyToken !== undefined && patch.verifyToken.trim() !== ''
        ? patch.verifyToken.trim()
        : current.verifyToken,
    testPhone:
      patch.testPhone !== undefined
        ? normalizeGhanaPhone(patch.testPhone)
        : current.testPhone,
    routeAllToTestPhone:
      typeof patch.routeAllToTestPhone === 'boolean'
        ? patch.routeAllToTestPhone
        : current.routeAllToTestPhone,
  }

  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(WA_CONFIG_FILE, JSON.stringify(next, null, 2), 'utf-8')

  if (next.provider === 'greenapi' && isWhatsAppConfigured(next)) {
    const base = cleanBaseUrl(next.greenApiUrl, next.greenIdInstance)
    try {
      await fetch(
        `${base}/waInstance${encodeURIComponent(
          next.greenIdInstance
        )}/setSettings/${encodeURIComponent(next.greenApiToken)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            incomingWebhook: 'yes',
            markIncomingMessagesReaded: 'yes',
          }),
        }
      )
    } catch {}
  }

  return next
}

export function isWhatsAppConfigured(cfg: WhatsAppConfig): boolean {
  if (cfg.provider === 'baileys') {
    return isBaileysConnected()
  }
  if (cfg.provider === 'greenapi') {
    return Boolean(cfg.greenApiUrl && cfg.greenIdInstance && cfg.greenApiToken)
  }
  return Boolean(cfg.phoneNumberId && cfg.accessToken)
}

export interface WhatsAppButton {
  id: string
  title: string
}

async function sendViaGreenApi(params: {
  to: string
  text: string
  buttons?: WhatsAppButton[]
  cfg: WhatsAppConfig
}): Promise<{ ok: boolean; messageId?: string; to?: string; error?: string }> {
  const { cfg } = params
  const toDigits = normalizeGhanaPhone(params.to)
  if (!toDigits || toDigits.length < 10) {
    return { ok: false, error: 'Invalid recipient phone number.' }
  }

  let bodyText = params.text
  if (params.buttons && params.buttons.length > 0) {
    const lines = params.buttons.map((b, idx) => `*${idx + 1}* — ${b.title}`)
    bodyText = `${bodyText}\n\nReply:\n${lines.join('\n')}`
  }

  const base = cleanBaseUrl(cfg.greenApiUrl, cfg.greenIdInstance)
  const url = `${base}/waInstance${encodeURIComponent(
    cfg.greenIdInstance
  )}/sendMessage/${encodeURIComponent(cfg.greenApiToken)}`

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: `${toDigits}@c.us`,
        message: bodyText.slice(0, 4000),
      }),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return {
        ok: false,
        to: toDigits,
        error:
          data?.message ||
          `Green-API error (${res.status}). Check credentials and QR connection.`,
      }
    }

    return {
      ok: true,
      to: toDigits,
      messageId: data?.idMessage,
    }
  } catch (err) {
    return {
      ok: false,
      to: toDigits,
      error:
        err instanceof Error ? err.message : 'Network error reaching Green-API',
    }
  }
}

export async function receiveGreenApiNotification(cfg: WhatsAppConfig) {
  if (!cfg.greenIdInstance || !cfg.greenApiToken) return null
  const base = cleanBaseUrl(cfg.greenApiUrl, cfg.greenIdInstance)
  const url = `${base}/waInstance${encodeURIComponent(
    cfg.greenIdInstance
  )}/receiveNotification/${encodeURIComponent(cfg.greenApiToken)}?receiveTimeout=2`

  try {
    const res = await fetch(url, { method: 'GET', cache: 'no-store' })
    if (!res.ok) return null
    const text = await res.text()
    if (!text || text === 'null') return null
    return JSON.parse(text) as {
      receiptId: number
      body?: {
        typeWebhook?: string
        idMessage?: string
        senderData?: { chatId?: string; sender?: string; senderName?: string }
        messageData?: {
          typeMessage?: string
          textMessageData?: { textMessage?: string }
          extendedTextMessageData?: { text?: string }
        }
      }
    }
  } catch {
    return null
  }
}

export async function deleteGreenApiNotification(
  cfg: WhatsAppConfig,
  receiptId: number
) {
  const base = cleanBaseUrl(cfg.greenApiUrl, cfg.greenIdInstance)
  const url = `${base}/waInstance${encodeURIComponent(
    cfg.greenIdInstance
  )}/deleteNotification/${encodeURIComponent(cfg.greenApiToken)}/${receiptId}`
  try {
    await fetch(url, { method: 'DELETE' })
  } catch {}
}

async function sendViaMeta(params: {
  to: string
  text: string
  buttons?: WhatsAppButton[]
  cfg: WhatsAppConfig
}): Promise<{ ok: boolean; messageId?: string; to?: string; error?: string }> {
  const { cfg } = params
  const to = normalizeGhanaPhone(params.to)
  if (!to || to.length < 10) {
    return { ok: false, error: 'Invalid recipient phone number.' }
  }

  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
    cfg.phoneNumberId
  )}/messages`

  const payload =
    params.buttons && params.buttons.length > 0
      ? {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: params.text.slice(0, 1024) },
            action: {
              buttons: params.buttons.slice(0, 3).map((b) => ({
                type: 'reply',
                reply: {
                  id: b.id.slice(0, 256),
                  title: b.title.slice(0, 20),
                },
              })),
            },
          },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: { body: params.text.slice(0, 4096) },
        }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await res.json()
    if (!res.ok) {
      return {
        ok: false,
        to,
        error:
          data?.error?.message ||
          `Meta API error (${res.status}). Check token and display name approval.`,
      }
    }

    return {
      ok: true,
      to,
      messageId: data?.messages?.[0]?.id,
    }
  } catch (err) {
    return {
      ok: false,
      to,
      error:
        err instanceof Error ? err.message : 'Network error reaching Meta API',
    }
  }
}

export async function sendWhatsAppMessage(params: {
  to: string
  text: string
  buttons?: WhatsAppButton[]
  config?: WhatsAppConfig
}): Promise<{
  ok: boolean
  messageId?: string
  to?: string
  error?: string
}> {
  const cfg = params.config || (await readWhatsAppConfig())
  if (!isWhatsAppConfigured(cfg)) {
    return {
      ok: false,
      error:
        'WhatsApp is not connected yet. Open Connect WhatsApp to configure Green-API or Meta.',
    }
  }

  if (cfg.provider === 'baileys') {
    return sendBaileysMessage({
      to: params.to,
      text: params.text,
      buttons: params.buttons,
    })
  }
  if (cfg.provider === 'greenapi') {
    return sendViaGreenApi({ ...params, cfg })
  }
  return sendViaMeta({ ...params, cfg })
}

export async function sendWhatsAppHelloTemplate(params: {
  to: string
  config?: WhatsAppConfig
}): Promise<{ ok: boolean; messageId?: string; to?: string; error?: string }> {
  const cfg = params.config || (await readWhatsAppConfig())
  if (cfg.provider === 'baileys') {
    return sendBaileysMessage({
      to: params.to,
      text: 'Akwaaba! PruAI by Kirulabs is live on your WhatsApp (Self-Hosted Open Source).',
    })
  }
  if (cfg.provider === 'greenapi') {
    return sendViaGreenApi({
      to: params.to,
      text: 'Akwaaba! PruAI by Kirulabs is live on your WhatsApp via Green-API.',
      cfg,
    })
  }
  if (!cfg.phoneNumberId || !cfg.accessToken) {
    return { ok: false, error: 'Meta Cloud API not configured.' }
  }
  const to = normalizeGhanaPhone(params.to)
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
    cfg.phoneNumberId
  )}/messages`

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: 'hello_world',
          language: { code: 'en_US' },
        },
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      return {
        ok: false,
        to,
        error: data?.error?.message || `Meta template error (${res.status})`,
      }
    }
    return { ok: true, to, messageId: data?.messages?.[0]?.id }
  } catch (err) {
    return {
      ok: false,
      to,
      error: err instanceof Error ? err.message : 'Network error',
    }
  }
}
