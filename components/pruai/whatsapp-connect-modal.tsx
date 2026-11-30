'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  Unplug,
  X,
} from 'lucide-react'
import type { WhatsAppProvider } from '@/lib/whatsapp-cloud'

interface BaileysStatus {
  status: 'disconnected' | 'connecting' | 'qr' | 'connected'
  qrDataUrl: string | null
  phone: string | null
  error: string | null
  hasSavedSession: boolean
}

interface WhatsAppConnectModalProps {
  open: boolean
  onClose: () => void
  onStatusChange: (
    configured: boolean,
    testPhone: string,
    provider: WhatsAppProvider
  ) => void
}

export function WhatsAppConnectModal({
  open,
  onClose,
  onStatusChange,
}: WhatsAppConnectModalProps) {
  const [provider, setProvider] = useState<WhatsAppProvider>('baileys')
  const [greenApiUrl, setGreenApiUrl] = useState('https://7107.api.greenapi.com')
  const [greenIdInstance, setGreenIdInstance] = useState('')
  const [greenApiToken, setGreenApiToken] = useState('')
  const [hasGreenToken, setHasGreenToken] = useState(false)
  const [phoneNumberId, setPhoneNumberId] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [hasMetaToken, setHasMetaToken] = useState(false)
  const [verifyToken, setVerifyToken] = useState('pruai_verify_2026')
  const [testPhone, setTestPhone] = useState('0547601618')
  const [routeAll, setRouteAll] = useState(false)
  const [saving, setSaving] = useState(false)
  const [baileysBusy, setBaileysBusy] = useState(false)
  const [baileys, setBaileys] = useState<BaileysStatus>({
    status: 'disconnected',
    qrDataUrl: null,
    phone: null,
    error: null,
    hasSavedSession: false,
  })
  const [copied, setCopied] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    ok: boolean
    text: string
  } | null>(null)

  const refreshBaileys = useCallback(async () => {
    try {
      const res = await fetch('/api/pruai/whatsapp/baileys')
      if (!res.ok) return
      const data = (await res.json()) as BaileysStatus
      setBaileys(data)
      if (data.status === 'connected') {
        onStatusChange(true, testPhone, 'baileys')
      }
    } catch {}
  }, [onStatusChange, testPhone])

  useEffect(() => {
    if (!open) return
    setFeedback(null)
    fetch('/api/pruai/whatsapp/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return
        const p: WhatsAppProvider =
          data.provider === 'meta'
            ? 'meta'
            : data.provider === 'baileys'
            ? 'baileys'
            : 'greenapi'
        setProvider(p)
        setGreenApiUrl(data.greenApiUrl || 'https://7107.api.greenapi.com')
        setGreenIdInstance(data.greenIdInstance || '')
        setHasGreenToken(Boolean(data.hasGreenToken))
        setPhoneNumberId(data.phoneNumberId || '')
        setHasMetaToken(Boolean(data.hasToken))
        setVerifyToken(data.verifyToken || 'pruai_verify_2026')
        setTestPhone(data.testPhone || '0547601618')
        setRouteAll(Boolean(data.routeAllToTestPhone))
      })
      .catch(() => {})
    refreshBaileys()
  }, [open, refreshBaileys])

  useEffect(() => {
    if (!open || provider !== 'baileys') return
    if (baileys.status !== 'connecting' && baileys.status !== 'qr') return
    const t = setInterval(refreshBaileys, 1800)
    return () => clearInterval(t)
  }, [open, provider, baileys.status, refreshBaileys])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleBaileysAction = async (action: 'start' | 'disconnect') => {
    setBaileysBusy(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/pruai/whatsapp/baileys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (res.ok) {
        const data = (await res.json()) as BaileysStatus
        setBaileys(data)
        if (action === 'disconnect') {
          onStatusChange(false, testPhone, 'baileys')
          setFeedback({ ok: true, text: 'Open-source WhatsApp session disconnected.' })
        }
      }
    } catch {
      setFeedback({ ok: false, text: 'Could not reach Baileys session endpoint.' })
    } finally {
      setBaileysBusy(false)
    }
  }

  const saveConfig = async (options?: {
    sendTest?: boolean
    useHelloTemplate?: boolean
  }) => {
    setSaving(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/pruai/whatsapp/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          greenApiUrl,
          greenIdInstance,
          greenApiToken,
          phoneNumberId,
          accessToken,
          testPhone,
          verifyToken,
          routeAllToTestPhone: routeAll,
          sendTest: Boolean(options?.sendTest),
          useHelloTemplate: Boolean(options?.useHelloTemplate),
        }),
      })
      const data = await res.json()
      setHasGreenToken(Boolean(data.hasGreenToken))
      setHasMetaToken(Boolean(data.hasToken))
      setGreenApiToken('')
      setAccessToken('')
      onStatusChange(
        Boolean(data.configured),
        data.testPhone || testPhone,
        data.provider || provider
      )

      if (options?.sendTest) {
        if (data.testResult?.ok) {
          setFeedback({
            ok: true,
            text: `Sent to WhatsApp (${data.testResult.to})! Check the phone now.`,
          })
        } else {
          setFeedback({
            ok: false,
            text:
              data.testResult?.error ||
              'Saved, but test send failed. Make sure your session is connected.',
          })
        }
      } else {
        setFeedback({
          ok: true,
          text: data.configured
            ? 'WhatsApp Live connected.'
            : 'Settings saved.',
        })
      }
    } catch {
      setFeedback({ ok: false, text: 'Could not save settings.' })
    } finally {
      setSaving(false)
    }
  }

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val)
    setCopied(key)
    setTimeout(() => setCopied(null), 1500)
  }

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-domain'
  const webhookUrl = `${origin}/api/pruai/whatsapp/webhook`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <h2 className="text-sm font-semibold text-neutral-950">
              Connect WhatsApp
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-neutral-100 p-1 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setProvider('baileys')
                setFeedback(null)
                refreshBaileys()
              }}
              className={`rounded-lg py-1.5 font-semibold transition cursor-pointer ${
                provider === 'baileys'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              Open Source ($0)
            </button>
            <button
              type="button"
              onClick={() => {
                setProvider('greenapi')
                setFeedback(null)
              }}
              className={`rounded-lg py-1.5 font-semibold transition cursor-pointer ${
                provider === 'greenapi'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              Green-API
            </button>
            <button
              type="button"
              onClick={() => {
                setProvider('meta')
                setFeedback(null)
              }}
              className={`rounded-lg py-1.5 font-semibold transition cursor-pointer ${
                provider === 'meta'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              Meta Cloud
            </button>
          </div>

          {provider === 'baileys' && (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-neutral-950">
                    Self-Hosted Baileys (Zero Subscription)
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Link once with QR. Customers never scan anything.
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    baileys.status === 'connected'
                      ? 'bg-emerald-100 text-emerald-800'
                      : baileys.status === 'qr'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-neutral-200 text-neutral-700'
                  }`}
                >
                  {baileys.status === 'connected'
                    ? 'Connected'
                    : baileys.status === 'qr'
                    ? 'Scan QR'
                    : baileys.status === 'connecting'
                    ? 'Connecting...'
                    : 'Offline'}
                </span>
              </div>

              {baileys.status === 'connected' ? (
                <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                  <span>
                    Linked sender:{' '}
                    <strong className="font-mono">
                      +{baileys.phone || 'Connected'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    disabled={baileysBusy}
                    onClick={() => handleBaileysAction('disconnect')}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 hover:text-[#ED1B2E] cursor-pointer"
                  >
                    <Unplug className="h-3 w-3" />
                    Disconnect
                  </button>
                </div>
              ) : baileys.status === 'qr' && baileys.qrDataUrl ? (
                <div className="flex flex-col items-center gap-2 rounded-xl bg-white border border-neutral-200 p-3">
                  <img
                    src={baileys.qrDataUrl}
                    alt="WhatsApp Link QR Code"
                    className="h-48 w-48 object-contain"
                  />
                  <p className="text-[11px] text-neutral-600 text-center">
                    On your sender phone: <strong>WhatsApp → Linked Devices → Link a Device</strong> and scan.
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={baileysBusy || baileys.status === 'connecting'}
                    onClick={() => handleBaileysAction('start')}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-neutral-900 px-3 py-2 text-xs font-semibold text-white hover:bg-[#ED1B2E] disabled:opacity-60 transition cursor-pointer"
                  >
                    {baileysBusy || baileys.status === 'connecting' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5" />
                    )}
                    {baileys.status === 'connecting'
                      ? 'Generating QR Code...'
                      : 'Start Free QR Session'}
                  </button>
                </div>
              )}

              {baileys.error && (
                <p className="text-[11px] text-rose-700">{baileys.error}</p>
              )}
            </div>
          )}

          {provider !== 'baileys' && (
            <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 px-3 py-2.5 text-[11px] text-neutral-600 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900">
                  {provider === 'greenapi'
                    ? 'Green-API (Hosted Bridge)'
                    : 'Official Meta Cloud API (Production)'}
                </span>
                <a
                  href={
                    provider === 'greenapi'
                      ? 'https://console.green-api.com/'
                      : 'https://developers.facebook.com/'
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#ED1B2E] hover:underline"
                >
                  {provider === 'greenapi' ? 'Open Green-API' : 'Meta Developers'}{' '}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {provider === 'greenapi' ? (
                <p>
                  Enter your Green-API <strong>apiUrl</strong>,{' '}
                  <strong>idInstance</strong>, and{' '}
                  <strong>apiTokenInstance</strong>.
                </p>
              ) : (
                <p>
                  Use Prudential Life Ghana&apos;s verified Meta Business
                  account for full production scale.
                </p>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-medium text-neutral-700">
                Fallback / Test Recipient Number (Ghana)
              </label>
              <input
                type="text"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="0595407871"
                className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
              />
            </div>

            {provider === 'greenapi' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    Green-API apiUrl
                  </label>
                  <input
                    type="text"
                    value={greenApiUrl}
                    onChange={(e) => setGreenApiUrl(e.target.value)}
                    placeholder="https://7107.api.greenapi.com"
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    idInstance
                  </label>
                  <input
                    type="text"
                    value={greenIdInstance}
                    onChange={(e) => setGreenIdInstance(e.target.value)}
                    placeholder="e.g. 710722817613"
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    apiTokenInstance{' '}
                    {hasGreenToken && (
                      <span className="font-normal text-emerald-700">
                        (Saved)
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={greenApiToken}
                    onChange={(e) => setGreenApiToken(e.target.value)}
                    placeholder={
                      hasGreenToken ? '••••••••••••••••' : 'Paste apiTokenInstance'
                    }
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
              </>
            )}

            {provider === 'meta' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    Meta Phone Number ID
                  </label>
                  <input
                    type="text"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    placeholder="e.g. 1509292605593823"
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    Meta Access Token{' '}
                    {hasMetaToken && (
                      <span className="font-normal text-emerald-700">
                        (Saved)
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder={hasMetaToken ? '••••••••••••••••' : 'EAA...'}
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
              </>
            )}

            <label className="flex items-center gap-2 text-xs text-neutral-600 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={routeAll}
                onChange={(e) => setRouteAll(e.target.checked)}
                className="rounded accent-[#ED1B2E]"
              />
              Route all demo nudges to test recipient (uncheck to message CSV
              numbers directly)
            </label>
          </div>

          {feedback && (
            <div
              className={`rounded-lg px-3 py-2 text-xs ${
                feedback.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {provider === 'meta' && (
            <div className="border-t border-neutral-100 pt-3 space-y-1.5 text-[11px]">
              <p className="font-semibold text-neutral-800">Meta Webhook</p>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 border border-neutral-200 px-2.5 py-1.5">
                <span className="truncate font-mono text-neutral-700">
                  {webhookUrl}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('url', webhookUrl)}
                  className="text-neutral-500 hover:text-neutral-900 cursor-pointer shrink-0"
                >
                  {copied === 'url' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 border border-neutral-200 px-2.5 py-1.5">
                <span className="font-mono text-neutral-700">
                  Verify Token: <strong>{verifyToken}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => copyText('tok', verifyToken)}
                  className="text-neutral-500 hover:text-neutral-900 cursor-pointer shrink-0"
                >
                  {copied === 'tok' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => saveConfig({ sendTest: false })}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
          >
            Save
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveConfig({ sendTest: true, useHelloTemplate: false })}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#075E54] px-3 py-2 text-xs font-semibold text-white hover:bg-[#064e46] disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save &amp; Send Test
          </button>

          {provider === 'meta' && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                saveConfig({ sendTest: true, useHelloTemplate: true })
              }
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
            >
              Hello Template
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
