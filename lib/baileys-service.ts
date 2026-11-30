import { promises as fs } from 'fs'
import path from 'path'
import makeWASocket, {
  DisconnectReason,
  WASocket,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import QRCode from 'qrcode'

export type BaileysConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'qr'
  | 'connected'

export interface BaileysStatusSnapshot {
  status: BaileysConnectionState
  qrDataUrl: string | null
  phone: string | null
  error: string | null
  hasSavedSession: boolean
}

interface BaileysSingleton {
  sock: WASocket | null
  status: BaileysConnectionState
  qrDataUrl: string | null
  phone: string | null
  error: string | null
  starting: boolean
  appOrigin: string
  reconnectTimer: ReturnType<typeof setTimeout> | null
}

const AUTH_DIR = path.join(process.cwd(), '.data', 'baileys-auth')

const globalBaileys = globalThis as unknown as {
  __pruaiBaileys?: BaileysSingleton
}

function getSingleton(): BaileysSingleton {
  if (!globalBaileys.__pruaiBaileys) {
    globalBaileys.__pruaiBaileys = {
      sock: null,
      status: 'disconnected',
      qrDataUrl: null,
      phone: null,
      error: null,
      starting: false,
      appOrigin: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
      reconnectTimer: null,
    }
  }
  return globalBaileys.__pruaiBaileys
}

export async function hasBaileysSavedSession(): Promise<boolean> {
  try {
    await fs.access(path.join(AUTH_DIR, 'creds.json'))
    return true
  } catch {
    return false
  }
}

export async function getBaileysStatus(): Promise<BaileysStatusSnapshot> {
  const s = getSingleton()
  const hasSavedSession = await hasBaileysSavedSession()
  return {
    status: s.status,
    qrDataUrl: s.qrDataUrl,
    phone: s.phone,
    error: s.error,
    hasSavedSession,
  }
}

export function isBaileysConnected(): boolean {
  const s = getSingleton()
  return s.status === 'connected' && Boolean(s.sock)
}

export async function startBaileysSession(
  appOrigin?: string
): Promise<BaileysStatusSnapshot> {
  const s = getSingleton()
  if (appOrigin) {
    s.appOrigin = appOrigin.replace(/\/+$/, '')
  }

  if (s.status === 'connected' && s.sock) {
    return getBaileysStatus()
  }
  if (s.starting) {
    return getBaileysStatus()
  }

  s.starting = true
  s.status = 'connecting'
  s.error = null
  if (s.reconnectTimer) {
    clearTimeout(s.reconnectTimer)
    s.reconnectTimer = null
  }

  try {
    await fs.mkdir(AUTH_DIR, { recursive: true })
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR)

    let version: [number, number, number] | undefined
    try {
      const latest = await fetchLatestBaileysVersion()
      version = latest.version
    } catch {
      version = undefined
    }

    const sock = makeWASocket({
      auth: state,
      version,
      logger: pino({ level: 'silent' }) as never,
      browser: ['PruAI by Kirulabs', 'Chrome', '1.0.0'],
      markOnlineOnConnect: false,
      syncFullHistory: false,
    })

    s.sock = sock
    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update

      if (qr) {
        try {
          s.qrDataUrl = await QRCode.toDataURL(qr, {
            width: 260,
            margin: 2,
            color: { dark: '#0A0A0A', light: '#FFFFFF' },
          })
          s.status = 'qr'
          s.error = null
        } catch (err) {
          s.error =
            err instanceof Error ? err.message : 'Failed to render QR code'
        }
      }

      if (connection === 'open') {
        s.status = 'connected'
        s.qrDataUrl = null
        s.error = null
        const rawId = sock.user?.id || ''
        s.phone = rawId.split(':')[0].split('@')[0] || null
      }

      if (connection === 'close') {
        const statusCode = (
          lastDisconnect?.error as { output?: { statusCode?: number } }
        )?.output?.statusCode
        const loggedOut = statusCode === DisconnectReason.loggedOut

        s.sock = null
        s.qrDataUrl = null

        if (loggedOut) {
          s.status = 'disconnected'
          s.phone = null
          s.error = 'Session logged out. Click Start QR Session to reconnect.'
          await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {})
        } else {
          s.status = 'connecting'
          s.error = null
          if (!s.reconnectTimer) {
            s.reconnectTimer = setTimeout(() => {
              s.reconnectTimer = null
              startBaileysSession(s.appOrigin).catch(() => {})
            }, 2500)
          }
        }
      }
    })

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return

      const { readWhatsAppConfig } = await import('@/lib/whatsapp-cloud')
      const { handleInboundWhatsAppMessage } = await import(
        '@/lib/pruai-inbound'
      )

      const cfg = await readWhatsAppConfig()
      if (cfg.provider !== 'baileys') return

      for (const msg of messages) {
        if (!msg.message || msg.key.fromMe) continue

        const keyObj = msg.key as {
          remoteJid?: string | null
          remoteJidAlt?: string | null
          id?: string | null
        }
        const remoteJid = keyObj.remoteJid || ''
        if (
          !remoteJid ||
          remoteJid.endsWith('@g.us') ||
          remoteJid === 'status@broadcast'
        ) {
          continue
        }

        const phoneJid =
          keyObj.remoteJidAlt && !keyObj.remoteJidAlt.endsWith('@lid')
            ? keyObj.remoteJidAlt
            : remoteJid

        const rawBody = (
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          ''
        ).trim()
        const isImage = Boolean(msg.message.imageMessage)
        if (!rawBody && !isImage) continue

        const dedupeKey = `baileys-${keyObj.id || `${phoneJid}-${Date.now()}`}`

        await handleInboundWhatsAppMessage({
          dedupeKey,
          rawPhone: phoneJid,
          rawBody,
          isImage,
          appOrigin: s.appOrigin,
          config: cfg,
        }).catch(() => {})
      }
    })
  } catch (err) {
    s.status = 'disconnected'
    s.error =
      err instanceof Error ? err.message : 'Failed to start Baileys session'
  } finally {
    s.starting = false
  }

  return getBaileysStatus()
}

export async function disconnectBaileysSession(): Promise<BaileysStatusSnapshot> {
  const s = getSingleton()
  if (s.reconnectTimer) {
    clearTimeout(s.reconnectTimer)
    s.reconnectTimer = null
  }
  if (s.sock) {
    try {
      await s.sock.logout()
    } catch {}
    try {
      s.sock.end(undefined)
    } catch {}
  }
  s.sock = null
  s.status = 'disconnected'
  s.qrDataUrl = null
  s.phone = null
  s.error = null
  await fs.rm(AUTH_DIR, { recursive: true, force: true }).catch(() => {})
  return getBaileysStatus()
}

export async function sendBaileysMessage(params: {
  to: string
  text: string
  buttons?: { id: string; title: string }[]
}): Promise<{ ok: boolean; messageId?: string; to?: string; error?: string }> {
  const s = getSingleton()

  if ((!s.sock || s.status !== 'connected') && (await hasBaileysSavedSession())) {
    await startBaileysSession(s.appOrigin)
    await new Promise((r) => setTimeout(r, 1500))
  }

  if (!s.sock || s.status !== 'connected') {
    return {
      ok: false,
      error:
        'Open-source WhatsApp (Baileys) is not connected yet. Open Connect WhatsApp and scan the QR code once.',
    }
  }

  const digits = params.to.replace(/\D/g, '')
  const normalized =
    digits.startsWith('0') && digits.length === 10
      ? `233${digits.slice(1)}`
      : digits

  if (!normalized || normalized.length < 10) {
    return { ok: false, error: 'Invalid recipient phone number.' }
  }

  let bodyText = params.text
  if (params.buttons && params.buttons.length > 0) {
    const lines = params.buttons.map((b, idx) => `*${idx + 1}* — ${b.title}`)
    bodyText = `${bodyText}\n\nReply:\n${lines.join('\n')}`
  }

  try {
    const jid = `${normalized}@s.whatsapp.net`
    const sent = await s.sock.sendMessage(jid, {
      text: bodyText.slice(0, 4000),
    })
    return {
      ok: true,
      to: normalized,
      messageId: sent?.key?.id || `baileys-${Date.now()}`,
    }
  } catch (err) {
    return {
      ok: false,
      to: normalized,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to send message via Baileys',
    }
  }
}
