import crypto from 'crypto'
import { promises as fs } from 'fs'
import path from 'path'

export type MomoEnvironment = 'sandbox' | 'mtnghana'

export interface MtnMomoConfig {
  environment: MomoEnvironment
  subscriptionKey: string
  apiUser: string
  apiKey: string
  callbackHost: string
}

const DATA_DIR = path.join(process.cwd(), '.data')
const MOMO_CONFIG_FILE = path.join(DATA_DIR, 'pruai-momo.json')

function getBaseUrl(env: MomoEnvironment): string {
  return env === 'sandbox'
    ? 'https://sandbox.momodeveloper.mtn.com'
    : 'https://proxy.momoapi.mtn.com'
}

export function normalizeMomoMsisdn(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0') && digits.length === 10) {
    return `233${digits.slice(1)}`
  }
  return digits
}

export async function readMomoConfig(): Promise<MtnMomoConfig> {
  const envDefaults: MtnMomoConfig = {
    environment:
      process.env.MTN_MOMO_ENV === 'mtnghana' ? 'mtnghana' : 'sandbox',
    subscriptionKey: process.env.MTN_MOMO_SUBSCRIPTION_KEY || '',
    apiUser: process.env.MTN_MOMO_API_USER || '',
    apiKey: process.env.MTN_MOMO_API_KEY || '',
    callbackHost: process.env.MTN_MOMO_CALLBACK_HOST || 'pruai.kirulabs.com',
  }

  try {
    const raw = await fs.readFile(MOMO_CONFIG_FILE, 'utf-8')
    const saved = JSON.parse(raw) as Partial<MtnMomoConfig>
    return {
      environment:
        saved.environment === 'mtnghana' ? 'mtnghana' : envDefaults.environment,
      subscriptionKey: saved.subscriptionKey || envDefaults.subscriptionKey,
      apiUser: saved.apiUser || envDefaults.apiUser,
      apiKey: saved.apiKey || envDefaults.apiKey,
      callbackHost: saved.callbackHost || envDefaults.callbackHost,
    }
  } catch {
    return envDefaults
  }
}

export async function saveMomoConfig(
  patch: Partial<MtnMomoConfig>
): Promise<MtnMomoConfig> {
  const current = await readMomoConfig()
  const next: MtnMomoConfig = {
    environment:
      patch.environment === 'mtnghana' || patch.environment === 'sandbox'
        ? patch.environment
        : current.environment,
    subscriptionKey:
      patch.subscriptionKey !== undefined && patch.subscriptionKey.trim() !== ''
        ? patch.subscriptionKey.trim()
        : current.subscriptionKey,
    apiUser:
      patch.apiUser !== undefined
        ? patch.apiUser.trim()
        : current.apiUser,
    apiKey:
      patch.apiKey !== undefined && patch.apiKey.trim() !== ''
        ? patch.apiKey.trim()
        : current.apiKey,
    callbackHost:
      patch.callbackHost !== undefined && patch.callbackHost.trim() !== ''
        ? patch.callbackHost.trim()
        : current.callbackHost,
  }

  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(MOMO_CONFIG_FILE, JSON.stringify(next, null, 2), 'utf-8')
  return next
}

export function isMomoConfigured(cfg: MtnMomoConfig): boolean {
  return Boolean(cfg.subscriptionKey && cfg.apiUser && cfg.apiKey)
}

/**
 * Auto-provisions an MTN MoMo Sandbox API User + API Key from a single Subscription Key.
 */
export async function provisionSandboxCredentials(params: {
  subscriptionKey: string
  callbackHost?: string
}): Promise<{ ok: boolean; apiUser?: string; apiKey?: string; error?: string }> {
  const subKey = params.subscriptionKey.trim()
  if (!subKey) {
    return { ok: false, error: 'Subscription key is required.' }
  }

  const base = getBaseUrl('sandbox')
  const apiUser = crypto.randomUUID()
  const host = (params.callbackHost || 'pruai.kirulabs.com')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')

  try {
    const createRes = await fetch(`${base}/v1_0/apiuser`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Reference-Id': apiUser,
        'Ocp-Apim-Subscription-Key': subKey,
      },
      body: JSON.stringify({ providerCallbackHost: host }),
    })

    if (!createRes.ok && createRes.status !== 201) {
      const txt = await createRes.text().catch(() => '')
      return {
        ok: false,
        error: `MTN Sandbox user creation failed (${createRes.status}): ${txt || 'Check Primary Subscription Key for Collection product.'}`,
      }
    }

    const keyRes = await fetch(`${base}/v1_0/apiuser/${apiUser}/apikey`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': subKey,
      },
    })

    const keyData = (await keyRes.json().catch(() => ({}))) as {
      apiKey?: string
      message?: string
    }
    if (!keyRes.ok || !keyData.apiKey) {
      return {
        ok: false,
        error:
          keyData.message ||
          `MTN Sandbox API key generation failed (${keyRes.status}).`,
      }
    }

    return { ok: true, apiUser, apiKey: keyData.apiKey }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Network error contacting MTN MoMo Sandbox.',
    }
  }
}

async function getAccessToken(cfg: MtnMomoConfig): Promise<{
  ok: boolean
  token?: string
  error?: string
}> {
  const base = getBaseUrl(cfg.environment)
  const basic = Buffer.from(`${cfg.apiUser}:${cfg.apiKey}`).toString('base64')

  try {
    const res = await fetch(`${base}/collection/token/`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
      },
    })
    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string
      message?: string
    }
    if (!res.ok || !data.access_token) {
      return {
        ok: false,
        error:
          data.message || `MTN MoMo token request failed (${res.status}).`,
      }
    }
    return { ok: true, token: data.access_token }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Network error fetching MoMo token',
    }
  }
}

export interface MomoRequestToPayResult {
  ok: boolean
  liveApi: boolean
  referenceId: string
  financialTransactionId?: string
  status: 'SUCCESSFUL' | 'PENDING' | 'FAILED'
  currency: string
  amount: number
  msisdn: string
  error?: string
}

export async function triggerMomoRequestToPay(params: {
  amount: number
  phone: string
  externalId: string
  payerMessage: string
  payeeNote: string
  config?: MtnMomoConfig
}): Promise<MomoRequestToPayResult> {
  const cfg = params.config || (await readMomoConfig())
  const msisdn = normalizeMomoMsisdn(params.phone) || '233595407871'
  const referenceId = crypto.randomUUID()

  if (!isMomoConfigured(cfg)) {
    return {
      ok: true,
      liveApi: false,
      referenceId: `MOMO-${Math.floor(100000 + Math.random() * 900000)}`,
      status: 'SUCCESSFUL',
      currency: 'GHS',
      amount: params.amount,
      msisdn,
    }
  }

  const tokenRes = await getAccessToken(cfg)
  if (!tokenRes.ok || !tokenRes.token) {
    return {
      ok: false,
      liveApi: true,
      referenceId,
      status: 'FAILED',
      currency: cfg.environment === 'sandbox' ? 'EUR' : 'GHS',
      amount: params.amount,
      msisdn,
      error: tokenRes.error,
    }
  }

  const base = getBaseUrl(cfg.environment)
  // MTN MoMo Sandbox strictly requires EUR; live Ghana production uses GHS
  const currency = cfg.environment === 'sandbox' ? 'EUR' : 'GHS'

  try {
    const reqRes = await fetch(`${base}/collection/v1_0/requesttopay`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.token}`,
        'X-Reference-Id': referenceId,
        'X-Target-Environment': cfg.environment,
        'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(params.amount),
        currency,
        externalId: params.externalId,
        payer: {
          partyIdType: 'MSISDN',
          partyId: msisdn,
        },
        payerMessage: params.payerMessage.slice(0, 120),
        payeeNote: params.payeeNote.slice(0, 120),
      }),
    })

    if (!reqRes.ok && reqRes.status !== 202) {
      const txt = await reqRes.text().catch(() => '')
      return {
        ok: false,
        liveApi: true,
        referenceId,
        status: 'FAILED',
        currency,
        amount: params.amount,
        msisdn,
        error: `MTN RequestToPay failed (${reqRes.status}): ${txt}`,
      }
    }

    // Poll MTN status endpoint briefly (Sandbox resolves almost instantaneously)
    let finalStatus: 'SUCCESSFUL' | 'PENDING' | 'FAILED' = 'PENDING'
    let finTxId: string | undefined

    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 600))
      const statusRes = await fetch(
        `${base}/collection/v1_0/requesttopay/${referenceId}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${tokenRes.token}`,
            'X-Target-Environment': cfg.environment,
            'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
          },
        }
      )
      if (statusRes.ok) {
        const sData = (await statusRes.json().catch(() => ({}))) as {
          status?: string
          financialTransactionId?: string
        }
        if (sData.status === 'SUCCESSFUL') {
          finalStatus = 'SUCCESSFUL'
          finTxId = sData.financialTransactionId
          break
        }
        if (sData.status === 'FAILED' || sData.status === 'REJECTED') {
          finalStatus = 'FAILED'
          break
        }
      }
    }

    return {
      ok: finalStatus !== 'FAILED',
      liveApi: true,
      referenceId,
      financialTransactionId: finTxId,
      status: finalStatus,
      currency,
      amount: params.amount,
      msisdn,
      error:
        finalStatus === 'FAILED'
          ? 'MTN MoMo transaction was rejected or failed.'
          : undefined,
    }
  } catch (err) {
    return {
      ok: false,
      liveApi: true,
      referenceId,
      status: 'FAILED',
      currency,
      amount: params.amount,
      msisdn,
      error:
        err instanceof Error ? err.message : 'MTN MoMo API network error',
    }
  }
}
