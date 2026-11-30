'use client'

import React, { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Plus, RotateCcw, Search, Upload, X } from 'lucide-react'
import {
  LANGUAGE_LABELS,
  LanguageCode,
  PILOT_AB_CHART_DATA,
  PolicyRecord,
} from '@/lib/pruai-data'

interface PersistencyTabProps {
  policies: PolicyRecord[]
  csvImported: boolean
  onImportSampleCsv: () => Promise<void>
  onUploadCsvFile: (file: File) => Promise<void>
  onAddPolicy: (policy: {
    holderName: string
    phone?: string
    product: PolicyRecord['product']
    monthlyPremium: number
    overdueAmount: number
    daysPastDue: number
    preferredLanguage: LanguageCode
    city: string
  }) => Promise<void>
  onTriggerOutreach: (policy: PolicyRecord) => void
  onResetPolicy: (policy: PolicyRecord) => Promise<void>
  onRefreshNudges: () => Promise<void>
  activePolicyId: string | null
}

export function PersistencyTab({
  policies,
  csvImported,
  onImportSampleCsv,
  onUploadCsvFile,
  onAddPolicy,
  onTriggerOutreach,
  onResetPolicy,
  onRefreshNudges,
  activePolicyId,
}: PersistencyTabProps) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'overdue' | 'saved'>('all')
  const [showAddForm, setShowAddForm] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [holderName, setHolderName] = useState('')
  const [phone, setPhone] = useState('')
  const [product, setProduct] =
    useState<PolicyRecord['product']>('Farewell Plan')
  const [monthlyPremium, setMonthlyPremium] = useState(200)
  const [daysPastDue, setDaysPastDue] = useState(28)
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>('tw')

  const filteredPolicies = useMemo(() => {
    return policies.filter((p) => {
      const matchesFilter =
        filter === 'all'
          ? true
          : filter === 'overdue'
          ? p.status === 'overdue' || p.status === 'contacted'
          : p.status === 'recovered' || p.status === 'holiday_approved'

      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        p.holderName.toLowerCase().includes(q) ||
        p.policyNumber.toLowerCase().includes(q) ||
        p.product.toLowerCase().includes(q)

      return matchesFilter && matchesSearch
    })
  }, [policies, search, filter])

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      await onUploadCsvFile(file)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!holderName.trim()) return
    await onAddPolicy({
      holderName: holderName.trim(),
      phone: phone.trim() || undefined,
      product,
      monthlyPremium,
      overdueAmount: monthlyPremium * 2,
      daysPastDue,
      preferredLanguage,
      city: 'Accra',
    })
    setHolderName('')
    setPhone('')
    setShowAddForm(false)
  }

  const statusBadge = (status: PolicyRecord['status']) => {
    switch (status) {
      case 'recovered':
        return <span className="text-xs font-medium text-emerald-700">Paid</span>
      case 'holiday_approved':
        return <span className="text-xs font-medium text-sky-700">Paused</span>
      case 'contacted':
        return <span className="text-xs font-medium text-amber-700">Sent</span>
      case 'opted_out':
        return (
          <span className="text-xs font-medium text-neutral-400">Opt-out</span>
        )
      default:
        return (
          <span className="text-xs font-medium text-[#ED1B2E]">Overdue</span>
        )
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-neutral-900">
            6-Week Recovery Rate
          </h3>
          <div className="flex items-center gap-4 text-[11px] text-neutral-500">
            <span className="flex items-center gap-1.5 text-neutral-900 font-medium">
              <span className="h-2 w-2 rounded-full bg-[#ED1B2E]" />
              PruAI (39%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-neutral-300" />
              Control (17%)
            </span>
          </div>
        </div>

        <div className="h-32 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={PILOT_AB_CHART_DATA}
              margin={{ top: 4, right: 8, left: -28, bottom: 0 }}
            >
              <defs>
                <linearGradient id="pruAiRed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ED1B2E" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#ED1B2E" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="week"
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
                unit="%"
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e5e5e5',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="pruAI"
                name="PruAI"
                stroke="#ED1B2E"
                strokeWidth={2}
                fill="url(#pruAiRed)"
              />
              <Area
                type="monotone"
                dataKey="control"
                name="Control"
                stroke="#a3a3a3"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-neutral-950">
            Policies{' '}
            <span className="font-normal text-neutral-400">
              ({filteredPolicies.length})
            </span>
          </h3>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowAddForm((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              {showAddForm ? (
                <X className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add
            </button>

            <label className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Importing...' : 'CSV'}
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {!csvImported && (
              <button
                type="button"
                onClick={onImportSampleCsv}
                className="rounded-lg px-2 py-1 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition cursor-pointer"
              >
                Sample
              </button>
            )}

            <button
              type="button"
              onClick={onRefreshNudges}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              title="Reset all policies back to Overdue so you can nudge again"
            >
              <RotateCcw className="h-3 w-3" />
              Refresh
            </button>

            <a
              href="/api/pruai/export?type=sample-csv"
              className="inline-flex items-center rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition"
              title="Download Sample CSV Template"
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, policy number, or product..."
              className="w-full rounded-lg bg-neutral-50 py-1.5 pl-8 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-200"
            />
          </div>
          <div className="flex items-center gap-0.5 rounded-lg bg-neutral-100 p-0.5 text-[11px]">
            {(['all', 'overdue', 'saved'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md px-2.5 py-1 font-medium capitalize transition cursor-pointer ${
                  filter === f
                    ? 'bg-white text-neutral-950 shadow-2xs'
                    : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleQuickAdd}
            className="grid grid-cols-2 gap-2 border-b border-neutral-100 bg-neutral-50/80 p-3 sm:grid-cols-5"
          >
            <input
              type="text"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Full name"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs focus:outline-none"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (e.g. 0595407871)"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-mono focus:outline-none"
            />
            <select
              value={product}
              onChange={(e) =>
                setProduct(e.target.value as PolicyRecord['product'])
              }
              className="rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs focus:outline-none"
            >
              <option value="Farewell Plan">Farewell Plan</option>
              <option value="Edusave">Edusave</option>
              <option value="Hospital Cash">Hospital Cash</option>
              <option value="WealthMaster">WealthMaster</option>
            </select>
            <input
              type="number"
              min={50}
              step={50}
              value={monthlyPremium}
              onChange={(e) => setMonthlyPremium(Number(e.target.value))}
              placeholder="GHS/mo"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-mono focus:outline-none"
            />
            <div className="flex gap-1.5 col-span-2 sm:col-span-1">
              <select
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as LanguageCode)
                }
                className="w-1/2 rounded-lg border border-neutral-200 bg-white px-1.5 py-1.5 text-xs focus:outline-none"
              >
                <option value="tw">Twi</option>
                <option value="en">EN</option>
                <option value="pidgin">Pidgin</option>
              </select>
              <button
                type="submit"
                className="w-1/2 rounded-lg bg-neutral-900 py-1.5 text-xs font-medium text-white hover:bg-[#ED1B2E] cursor-pointer"
              >
                Save
              </button>
            </div>
            <input
              type="hidden"
              value={daysPastDue}
              onChange={(e) => setDaysPastDue(Number(e.target.value))}
            />
          </form>
        )}

        <div className="divide-y divide-neutral-100 max-h-[380px] overflow-y-auto">
          {filteredPolicies.map((policy) => {
            const isActive = activePolicyId === policy.id
            const done =
              policy.status === 'recovered' ||
              policy.status === 'holiday_approved'

            return (
              <div
                key={policy.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition ${
                  isActive ? 'bg-neutral-50' : 'hover:bg-neutral-50/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-neutral-900 truncate">
                      {policy.holderName}
                    </p>
                    <span className="font-mono text-[11px] text-neutral-400">
                      {policy.policyNumber}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500">
                    {policy.product} • GHS {policy.overdueAmount} •{' '}
                    {policy.daysPastDue}d late •{' '}
                    {LANGUAGE_LABELS[policy.preferredLanguage]}
                    {policy.phone ? ` • ${policy.phone}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {statusBadge(policy.status)}
                  {done || policy.status === 'opted_out' ? (
                    <button
                      type="button"
                      onClick={() => onResetPolicy(policy)}
                      className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 transition cursor-pointer"
                      title="Reset this policy to Overdue"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTriggerOutreach(policy)}
                      className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#ED1B2E] transition cursor-pointer"
                    >
                      Nudge
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          {filteredPolicies.length === 0 && (
            <div className="py-8 text-center text-xs text-neutral-400">
              No matching policies.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
