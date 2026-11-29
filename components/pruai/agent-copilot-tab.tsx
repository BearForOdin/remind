'use client'

import React, { useState } from 'react'
import {
  AgentVerificationRecord,
  LANGUAGE_LABELS,
  LanguageCode,
  PRODUCT_RULES,
} from '@/lib/pruai-data'

interface AgentCopilotTabProps {
  verifications: AgentVerificationRecord[]
  onSendWelcomeCheck: (params: {
    customerName: string
    agentName: string
    product: keyof typeof PRODUCT_RULES
    monthlyPremium: number
    coverAmount: number
    language: LanguageCode
  }) => void
}

export function AgentCopilotTab({
  verifications,
  onSendWelcomeCheck,
}: AgentCopilotTabProps) {
  const [product, setProduct] =
    useState<keyof typeof PRODUCT_RULES>('Farewell Plan')
  const [customerName, setCustomerName] = useState('Abena Serwaa')
  const [monthlyPremium, setMonthlyPremium] = useState(200)
  const [language, setLanguage] = useState<LanguageCode>('tw')

  const rule = PRODUCT_RULES[product]
  const coverAmount = monthlyPremium * rule.multiplier

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!customerName.trim()) return
    onSendWelcomeCheck({
      customerName: customerName.trim(),
      agentName: 'Kofi Mensah',
      product,
      monthlyPremium,
      coverAmount,
      language,
    })
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4"
      >
        <h3 className="text-sm font-semibold text-neutral-900">
          Quote & Welcome Check
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-neutral-500">Product</label>
            <select
              value={product}
              onChange={(e) =>
                setProduct(e.target.value as keyof typeof PRODUCT_RULES)
              }
              className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none"
            >
              {Object.keys(PRODUCT_RULES).map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-neutral-500">Customer</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-neutral-500">Monthly Premium</span>
              <span className="font-mono font-semibold text-neutral-900">
                GHS {monthlyPremium}
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={1000}
              step={50}
              value={monthlyPremium}
              onChange={(e) => setMonthlyPremium(Number(e.target.value))}
              className="mt-2 w-full accent-[#ED1B2E] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-500 mb-1">
              Language
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['tw', 'en', 'pidgin'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition cursor-pointer ${
                    language === code
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-neutral-50 p-3.5 border border-neutral-100">
          <div>
            <p className="text-[11px] text-neutral-500">{rule.benefitLabel}</p>
            <p className="mt-0.5 font-mono text-base font-bold text-neutral-950">
              GHS {coverAmount.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-neutral-500">Waiting Period</p>
            <p className="mt-0.5 text-xs font-medium text-neutral-800">
              {rule.waitingPeriod}
            </p>
          </div>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-[#ED1B2E] py-2.5 text-xs font-semibold text-white hover:bg-[#d11527] transition cursor-pointer"
        >
          Send Welcome Check to WhatsApp
        </button>
      </form>

      <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden">
        <div className="border-b border-neutral-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-neutral-900">
            Recent Confirmations
          </h3>
        </div>
        <div className="divide-y divide-neutral-100">
          {verifications.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between px-4 py-2.5 text-xs"
            >
              <div>
                <p className="font-medium text-neutral-900">
                  {item.customerName}
                </p>
                <p className="text-neutral-500">
                  {item.product} • GHS {item.monthlyPremium}/mo •{' '}
                  {LANGUAGE_LABELS[item.language]}
                </p>
              </div>
              <span
                className={`text-xs font-medium ${
                  item.status === 'verified'
                    ? 'text-emerald-700'
                    : 'text-amber-600'
                }`}
              >
                {item.status === 'verified' ? 'Confirmed' : 'Pending →'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
