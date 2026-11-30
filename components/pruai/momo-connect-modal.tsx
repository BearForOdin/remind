'use client'

import React, { useEffect, useState } from 'react'
import { ArrowLeft, ExternalLink, Loader2, Smartphone, X } from 'lucide-react'

interface MomoConnectModalProps {
  open: boolean
  onClose: () => void
  onStatusChange: (configured: boolean, env: 'sandbox' | 'mtnghana') => void
}

export function MomoConnectModal({
  open,
  onClose,
  onStatusChange,
}: MomoConnectModalProps) {
  const [environment, setEnvironment] = useState<'sandbox' | 'mtnghana'>(
    'sandbox'
  )
  const [subscriptionKey, setSubscriptionKey] = useState('')
  const [hasSubKey, setHasSubKey] = useState(false)
  const [apiUser, setApiUser] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [hasApiKey, setHasApiKey] = useState(false)
  const [testPhone, setTestPhone] = useState('0595407871')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{
    ok: boolean
    text: string
  } | null>(null)

  useEffect(() => {
    if (!open) return
    setFeedback(null)
    fetch('/api/pruai/momo/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return
        setEnvironment(data.environment === 'mtnghana' ? 'mtnghana' : 'sandbox')
        setHasSubKey(Boolean(data.hasSubscriptionKey))
        setApiUser(data.apiUser || '')
        setHasApiKey(Boolean(data.hasApiKey))
      })
      .catch(() => {})
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleSave = async (sendTest: boolean) => {
    setSaving(true)
    setFeedback(null)
    try {
      const res = await fetch('/api/pruai/momo/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          environment,
          subscriptionKey,
          apiUser: environment === 'mtnghana' ? apiUser : undefined,
          apiKey: environment === 'mtnghana' ? apiKey : undefined,
          autoProvision: environment === 'sandbox' && Boolean(subscriptionKey.trim()),
          sendTest,
          testPhone,
        }),
      })
      const data = await res.json()
      if (!data.ok) {
        setFeedback({
          ok: false,
          text: data.error || 'Could not provision MTN MoMo credentials.',
        })
        return
      }

      setHasSubKey(Boolean(data.hasSubscriptionKey))
      setApiUser(data.apiUser || '')
      setHasApiKey(Boolean(data.hasApiKey))
      setSubscriptionKey('')
      setApiKey('')
      onStatusChange(Boolean(data.configured), data.environment || environment)

      if (sendTest && data.testResult) {
        if (data.testResult.ok) {
          const tx =
            data.testResult.financialTransactionId ||
            data.testResult.referenceId
          setFeedback({
            ok: true,
            text: `MTN MoMo ${data.environment} API verified! Status: ${data.testResult.status} (Tx: ${tx}).`,
          })
        } else {
          setFeedback({
            ok: false,
            text:
              data.testResult.error ||
              'Connected, but test Request-to-Pay failed.',
          })
        }
      } else {
        setFeedback({
          ok: true,
          text: data.configured
            ? `MTN MoMo ${data.environment} API connected & ready.`
            : 'Saved. Paste your Primary Subscription Key to activate.',
        })
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error saving MTN MoMo config.' })
    } finally {
      setSaving(false)
    }
  }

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
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#FFCB05] px-1.5 py-0.5 text-[10px] font-bold text-neutral-950">
                MoMo
              </span>
              <h2 className="text-sm font-semibold text-neutral-950">
                MTN MoMo Collection API
              </h2>
            </div>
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
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setEnvironment('sandbox')
                setFeedback(null)
              }}
              className={`rounded-lg py-1.5 font-semibold transition cursor-pointer ${
                environment === 'sandbox'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              Sandbox (Free Test)
            </button>
            <button
              type="button"
              onClick={() => {
                setEnvironment('mtnghana')
                setFeedback(null)
              }}
              className={`rounded-lg py-1.5 font-semibold transition cursor-pointer ${
                environment === 'mtnghana'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              MTN Ghana Live
            </button>
          </div>

          <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 px-3 py-2.5 text-[11px] text-neutral-600 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-neutral-900">
                {environment === 'sandbox'
                  ? '1-Key Auto-Provisioning'
                  : 'Prudential Live Merchant Credentials'}
              </span>
              <a
                href="https://momodeveloper.mtn.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#ED1B2E] hover:underline"
              >
                MoMo Developer <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            {environment === 'sandbox' ? (
              <p>
                Sign in at <strong>momodeveloper.mtn.com</strong> →{' '}
                <strong>Products → Collection → Subscribe</strong> → copy your{' '}
                <strong>Primary Key</strong> below. PruAI automatically creates
                your Sandbox API User &amp; API Key in 1 click.
              </p>
            ) : (
              <p>
                Enter Prudential Life Ghana&apos;s approved MTN Ghana
                Collection Subscription Key, API User UUID, and API Key.
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-medium text-neutral-700">
                Collection Primary Subscription Key{' '}
                {hasSubKey && (
                  <span className="font-normal text-emerald-700">(Saved)</span>
                )}
              </label>
              <input
                type="password"
                value={subscriptionKey}
                onChange={(e) => setSubscriptionKey(e.target.value)}
                placeholder={
                  hasSubKey
                    ? '••••••••••••••••••••••••••••••••'
                    : 'Paste Ocp-Apim-Subscription-Key'
                }
                className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
              />
            </div>

            {environment === 'sandbox' && apiUser && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900 space-y-0.5">
                <p className="font-semibold">Sandbox API User Provisioned ✓</p>
                <p className="font-mono text-[10px] truncate">
                  ID: {apiUser}
                </p>
              </div>
            )}

            {environment === 'mtnghana' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    API User (UUID)
                  </label>
                  <input
                    type="text"
                    value={apiUser}
                    onChange={(e) => setApiUser(e.target.value)}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    API Key{' '}
                    {hasApiKey && (
                      <span className="font-normal text-emerald-700">
                        (Saved)
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={hasApiKey ? '••••••••••••••••' : 'Paste API Key'}
                    className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-700">
                Test Payer MSISDN
              </label>
              <div className="relative mt-1">
                <Smartphone className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="0595407871"
                  className="w-full rounded-lg border border-neutral-200 py-1.5 pl-8 pr-3 text-xs font-mono text-neutral-900 focus:border-neutral-400 focus:outline-none"
                />
              </div>
            </div>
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
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-neutral-100 bg-neutral-50/70 px-5 py-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60 cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFCB05] px-3 py-2 text-xs font-bold text-neutral-950 hover:bg-[#f2c000] disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Connect &amp; Test Request-to-Pay
          </button>
        </div>
      </div>
    </div>
  )
}
