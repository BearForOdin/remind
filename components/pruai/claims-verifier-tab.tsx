'use client'

import React, { useState } from 'react'
import { Check, Loader2, Upload, X } from 'lucide-react'
import { ClaimScenario } from '@/lib/pruai-data'

interface ClaimsVerifierTabProps {
  claims: ClaimScenario[]
  selectedClaimId: string
  onSelectClaim: (id: string) => void
  onRunAudit: (id: string, file?: File) => Promise<void>
  onApprovePayout: (claim: ClaimScenario) => Promise<void>
  onEscalateClaim: (claim: ClaimScenario) => Promise<void>
}

export function ClaimsVerifierTab({
  claims,
  selectedClaimId,
  onSelectClaim,
  onRunAudit,
  onApprovePayout,
  onEscalateClaim,
}: ClaimsVerifierTabProps) {
  const [auditing, setAuditing] = useState(false)
  const [uploadedPreview, setUploadedPreview] = useState<{
    name: string
    url: string | null
  } | null>(null)

  const activeClaim =
    claims.find((c) => c.id === selectedClaimId) ?? claims[0]

  const handleAudit = async (file?: File) => {
    setAuditing(true)
    try {
      await onRunAudit(activeClaim.id, file)
    } finally {
      setAuditing(false)
    }
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const previewUrl = file.type.startsWith('image/')
      ? URL.createObjectURL(file)
      : null
    setUploadedPreview({ name: file.name, url: previewUrl })
    await handleAudit(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {claims.map((claim) => {
          const selected = claim.id === activeClaim.id
          return (
            <button
              key={claim.id}
              type="button"
              onClick={() => {
                setUploadedPreview(null)
                onSelectClaim(claim.id)
              }}
              className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                selected
                  ? 'border-neutral-900 bg-white'
                  : 'border-neutral-200 bg-white/70 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-neutral-400">
                  {claim.claimRef}
                </span>
                <span
                  className={`font-medium ${
                    claim.verdict === 'approve'
                      ? 'text-emerald-700'
                      : claim.verdict === 'rule_hold'
                      ? 'text-amber-700'
                      : 'text-[#ED1B2E]'
                  }`}
                >
                  {claim.verdict === 'approve'
                    ? 'Clean'
                    : claim.verdict === 'rule_hold'
                    ? 'Hold'
                    : 'Flagged'}
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-neutral-900 truncate">
                {claim.claimantName}
              </p>
              <p className="text-xs text-neutral-500">
                {claim.product} • GHS {claim.claimedAmount.toLocaleString()}
              </p>
            </button>
          )
        })}
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900">
              {activeClaim.claimantName} — {activeClaim.product}
            </h3>
            <p className="text-xs text-neutral-500">
              {activeClaim.facility} • {activeClaim.policyNumber}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Upload Doc
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={handleUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => handleAudit()}
              disabled={auditing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
            >
              {auditing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {auditing ? 'Checking...' : 'Run Check'}
            </button>
          </div>
        </div>

        {uploadedPreview && (
          <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
            {uploadedPreview.url && (
              <img
                src={uploadedPreview.url}
                alt={uploadedPreview.name}
                className="h-12 w-12 rounded-lg object-cover border border-neutral-200"
              />
            )}
            <div className="text-xs">
              <p className="font-medium text-neutral-900">
                {uploadedPreview.name}
              </p>
              <p className="text-neutral-500">Scanned via PruAI Claims API</p>
            </div>
          </div>
        )}

        {activeClaim.status === 'pending' && !auditing ? (
          <div className="py-10 text-center text-xs text-neutral-400">
            Click <strong className="text-neutral-700">Run Check</strong> or{' '}
            <strong className="text-neutral-700">Upload Doc</strong> to verify
            this claim.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3.5 py-2.5 text-xs">
              <span
                className={`font-semibold ${
                  activeClaim.verdict === 'approve'
                    ? 'text-emerald-700'
                    : activeClaim.verdict === 'rule_hold'
                    ? 'text-amber-700'
                    : 'text-[#ED1B2E]'
                }`}
              >
                {activeClaim.verdictLabel}
              </span>
              <span className="font-mono text-neutral-500">
                Risk: {activeClaim.fraudScore}%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Extracted Data
                </p>
                {activeClaim.extractedFields.map((field) => (
                  <div
                    key={field.label}
                    className="flex items-center justify-between text-xs py-1 border-b border-neutral-100 last:border-0"
                  >
                    <span className="text-neutral-500">{field.label}</span>
                    <span
                      className={`font-medium ${
                        field.flagged ? 'text-[#ED1B2E]' : 'text-neutral-900'
                      }`}
                    >
                      {field.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Policy Rules
                </p>
                {activeClaim.ruleChecks.map((check) => (
                  <div
                    key={check.label}
                    className="flex items-start gap-2 text-xs py-1"
                  >
                    {check.status === 'pass' ? (
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ED1B2E]" />
                    )}
                    <div>
                      <span className="font-medium text-neutral-900">
                        {check.label}
                      </span>{' '}
                      <span className="text-neutral-500">— {check.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2">
              {activeClaim.status === 'paid' ? (
                <div className="rounded-xl bg-emerald-50 py-2.5 text-center text-xs font-semibold text-emerald-800">
                  Paid GHS {activeClaim.claimedAmount.toLocaleString()} via MoMo
                </div>
              ) : activeClaim.status === 'escalated' ? (
                <div className="rounded-xl bg-neutral-100 py-2.5 text-center text-xs font-semibold text-neutral-700">
                  Escalated to Claims Officer
                </div>
              ) : activeClaim.verdict === 'approve' ? (
                <button
                  type="button"
                  onClick={() => onApprovePayout(activeClaim)}
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                >
                  Approve MoMo Payout (GHS{' '}
                  {activeClaim.claimedAmount.toLocaleString()})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onEscalateClaim(activeClaim)}
                  className="w-full rounded-xl bg-[#ED1B2E] py-2.5 text-xs font-semibold text-white hover:bg-[#d11527] transition cursor-pointer"
                >
                  Hold & Escalate to Officer
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
