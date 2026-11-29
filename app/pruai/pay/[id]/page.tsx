'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Check, Loader2, ShieldCheck, Smartphone } from 'lucide-react'
import type { PolicyRecord } from '@/lib/pruai-data'

const NETWORKS = [
  { id: 'MTN MoMo', label: 'MTN MoMo', accent: 'bg-[#FFCB05] text-neutral-950' },
  { id: 'Telecel Cash', label: 'Telecel Cash', accent: 'bg-[#E60000] text-white' },
  { id: 'AT Money', label: 'AT Money', accent: 'bg-[#0057B8] text-white' },
] as const

export default function OneTapMomoPayPage() {
  const params = useParams<{ id: string }>()
  const policyId = params?.id

  const [policy, setPolicy] = useState<PolicyRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [network, setNetwork] = useState<string>('MTN MoMo')
  const [momoPhone, setMomoPhone] = useState('')
  const [step, setStep] = useState<'review' | 'pin' | 'done'>('review')
  const [pin, setPin] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<{
    reference: string
    paidAt: string
    network: string
    whatsappDelivered: boolean
  } | null>(null)

  useEffect(() => {
    if (!policyId) return
    let active = true
    ;(async () => {
      try {
        const res = await fetch(`/api/pruai/pay/${encodeURIComponent(policyId)}`)
        if (!res.ok) {
          if (active) setError('Policy link not found or expired.')
          return
        }
        const data = await res.json()
        if (active && data.policy) {
          setPolicy(data.policy)
          setMomoPhone(data.policy.phone || '0595407871')
          if (data.policy.status === 'recovered') {
            setStep('done')
          }
        }
      } catch {
        if (active) setError('Could not load policy details.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [policyId])

  const handleTriggerPrompt = (e: React.FormEvent) => {
    e.preventDefault()
    setStep('pin')
  }

  const handleConfirmPin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!policy) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/pruai/pay/${encodeURIComponent(policy.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ network, momoPhone }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setError(data.error || 'Payment could not be completed.')
        setStep('review')
        return
      }
      if (data.policy) setPolicy(data.policy)
      setReceipt({
        reference: data.reference,
        paidAt: data.paidAt,
        network: data.network,
        whatsappDelivered: Boolean(data.whatsappDelivered),
      })
      setStep('done')
    } catch {
      setError('Network error while confirming MoMo payment.')
      setStep('review')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/pru-logo.png"
              alt="Prudential Life Ghana"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-semibold text-neutral-950 leading-tight">
                Prudential Life Ghana
              </p>
              <p className="text-[11px] text-neutral-500">
                1-Tap Mobile Money Renewal
              </p>
            </div>
          </div>
          <span className="rounded-md bg-[#FFCB05] px-2.5 py-1 text-[11px] font-bold text-neutral-950">
            *713*PRU#
          </span>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white shadow-xs overflow-hidden">
          <div className="h-1 w-full bg-[#ED1B2E]" />

          {loading ? (
            <div className="p-10 text-center text-xs text-neutral-500 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading policy details...
            </div>
          ) : error && !policy ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-medium text-neutral-900">{error}</p>
              <Link
                href="/pruai"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ED1B2E] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to PruAI Dashboard
              </Link>
            </div>
          ) : policy ? (
            <div className="p-5 space-y-5">
              {/* Policy Summary */}
              <div className="rounded-xl bg-neutral-50 border border-neutral-100 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Policyholder</span>
                  <span className="font-semibold text-neutral-950">
                    {policy.holderName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Policy Number</span>
                  <span className="font-mono font-medium text-neutral-900">
                    {policy.policyNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Plan</span>
                  <span className="text-neutral-900">{policy.product}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Direct Merchant</span>
                  <span className="font-medium text-neutral-900">
                    Prudential Life Insurance Ghana
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-neutral-200 text-sm">
                  <span className="font-medium text-neutral-700">
                    Amount Due
                  </span>
                  <span className="font-mono text-base font-bold text-neutral-950">
                    GHS {policy.overdueAmount.toLocaleString()}.00
                  </span>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              {step === 'review' && (
                <form onSubmit={handleTriggerPrompt} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1.5">
                      Mobile Money Network
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {NETWORKS.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => setNetwork(n.id)}
                          className={`rounded-xl border py-2 px-2 text-xs font-semibold transition cursor-pointer ${
                            network === n.id
                              ? `${n.accent} border-transparent shadow-2xs`
                              : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          {n.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1">
                      Mobile Money Number
                    </label>
                    <div className="relative">
                      <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="tel"
                        required
                        value={momoPhone}
                        onChange={(e) => setMomoPhone(e.target.value)}
                        placeholder="0595407871"
                        className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm font-mono text-neutral-950 focus:border-neutral-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#FFCB05] py-3 text-sm font-bold text-neutral-950 hover:bg-[#f2c000] transition cursor-pointer"
                  >
                    Pay GHS {policy.overdueAmount.toLocaleString()}.00 via {network}
                  </button>

                  <p className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Direct settlement to Prudential Life Ghana • Zero Kirulabs custody
                  </p>
                </form>
              )}

              {step === 'pin' && (
                <form onSubmit={handleConfirmPin} className="space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                    <p className="font-semibold">
                      {network} Authorization Prompt Sent
                    </p>
                    <p className="text-amber-900/80">
                      Approve debit of{' '}
                      <strong>GHS {policy.overdueAmount}.00</strong> to{' '}
                      <strong>Prudential Life Ghana</strong> on{' '}
                      <span className="font-mono">{momoPhone}</span>.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1">
                      Simulated MoMo PIN (Demo — enter any 4 digits)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 px-3 text-center text-lg tracking-[0.6em] font-mono text-neutral-950 focus:border-neutral-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setStep('review')}
                      className="w-1/3 rounded-xl border border-neutral-200 py-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 py-2.5 text-xs font-semibold text-white hover:bg-[#ED1B2E] disabled:opacity-60 transition cursor-pointer"
                    >
                      {submitting && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      {submitting ? 'Settling...' : 'Authorize Payment'}
                    </button>
                  </div>
                </form>
              )}

              {step === 'done' && (
                <div className="space-y-4 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
                    <Check className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-neutral-950">
                      Policy Active — Payment Confirmed
                    </h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      GHS {policy.overdueAmount.toLocaleString()}.00 settled to
                      Prudential Life Insurance Ghana.
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Receipt Ref</span>
                      <span className="font-mono font-semibold text-emerald-950">
                        {receipt?.reference || 'MOMO-CONFIRMED'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-800">Network</span>
                      <span className="font-medium text-emerald-950">
                        {receipt?.network || network}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-emerald-800">WhatsApp Receipt</span>
                      <span className="font-medium text-emerald-950">
                        {receipt?.whatsappDelivered
                          ? 'Delivered to WhatsApp ✓'
                          : 'Recorded on Dashboard'}
                      </span>
                    </div>
                  </div>

                  <Link
                    href="/pruai"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-neutral-950 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 transition"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Return to PruAI Dashboard
                  </Link>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <p className="text-center text-[11px] text-neutral-400">
          PruAI by Kirulabs • Act 843 &amp; NIC Act 1061 Sandbox Simulator
        </p>
      </div>
    </div>
  )
}
