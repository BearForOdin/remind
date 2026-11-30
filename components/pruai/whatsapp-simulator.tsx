'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Check, CheckCheck, Pause, Play, Send, X } from 'lucide-react'
import { ChatAction, ChatMessage, LanguageCode } from '@/lib/pruai-data'

interface WhatsAppSimulatorProps {
  activeContactName: string
  activeContactSubtitle: string
  language: LanguageCode
  onLanguageChange: (lang: LanguageCode) => void
  messages: ChatMessage[]
  onActionClick: (action: ChatAction) => void
  onSendFreeText: (text: string) => void
  pendingMomoPayment: {
    policyId: string
    policyNumber: string
    holderName: string
    amount: number
  } | null
  onConfirmMomo: () => void
  onCancelMomo: () => void
  whatsappLive?: boolean
  chatMode?: 'simulator' | 'live'
  onChatModeChange?: (mode: 'simulator' | 'live') => void
  livePhoneSuffix?: string
  momoPayHref?: string
  waMeHref?: string
}

export function WhatsAppSimulator({
  activeContactName,
  activeContactSubtitle,
  language,
  onLanguageChange,
  messages,
  onActionClick,
  onSendFreeText,
  pendingMomoPayment,
  onConfirmMomo,
  onCancelMomo,
  whatsappLive = false,
  chatMode = 'simulator',
  onChatModeChange,
  livePhoneSuffix,
  momoPayHref,
  waMeHref,
}: WhatsAppSimulatorProps) {
  const [inputText, setInputText] = useState('')
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [momoProcessing, setMomoProcessing] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, pendingMomoPayment])

  const handlePlayVoice = (msgId: string, transcript: string) => {
    if (typeof window === 'undefined') return
    if (playingId === msgId) {
      window.speechSynthesis?.cancel()
      setPlayingId(null)
      return
    }
    window.speechSynthesis?.cancel()
    setPlayingId(msgId)

    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(transcript)
      utterance.rate = 0.98
      utterance.onend = () => setPlayingId(null)
      utterance.onerror = () => setPlayingId(null)
      window.speechSynthesis.speak(utterance)
    } else {
      setTimeout(() => setPlayingId(null), 3000)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = inputText.trim()
    if (!trimmed) return
    onSendFreeText(trimmed)
    setInputText('')
  }

  const handleConfirmMomoClick = () => {
    setMomoProcessing(true)
    setTimeout(() => {
      setMomoProcessing(false)
      onConfirmMomo()
    }, 650)
  }

  return (
    <div className="flex flex-col rounded-2xl border border-neutral-200/90 bg-white shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200/80 px-3.5 py-2.5">
        {whatsappLive && onChatModeChange ? (
          <div className="flex items-center gap-0.5 rounded-lg bg-neutral-100 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onChatModeChange('simulator')}
              className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                chatMode === 'simulator'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              Simulator
            </button>
            <button
              type="button"
              onClick={() => onChatModeChange('live')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                chatMode === 'live'
                  ? 'bg-[#075E54] text-white'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live{livePhoneSuffix ? ` (${livePhoneSuffix})` : ''}
            </button>
          </div>
        ) : (
          <span className="text-xs font-medium text-neutral-600">
            WhatsApp Preview
          </span>
        )}

        <div className="flex items-center gap-0.5 rounded-lg bg-neutral-100/80 p-0.5 text-xs">
          {(['en', 'tw', 'pidgin'] as LanguageCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onLanguageChange(code)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                language === code
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {code === 'en' ? 'EN' : code === 'tw' ? 'Twi' : 'Pidgin'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative flex flex-col bg-[#F3F1EC] h-[516px]">
        <div className="flex items-center justify-between bg-[#075E54] px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 overflow-hidden rounded-full bg-white p-0.5 shrink-0">
              <img
                src="/pru-logo.png"
                alt="Prudential"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">
                Prudential Life Ghana
              </p>
              <p className="text-[11px] text-white/75">
                {activeContactName} • {activeContactSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3"
        >
          {messages.map((msg) => {
            if (msg.sender === 'system') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto w-fit rounded-full bg-neutral-900/10 px-3 py-1 text-[11px] text-neutral-600"
                >
                  {msg.text}
                </div>
              )
            }

            const isCustomer = msg.sender === 'customer'

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isCustomer ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[86%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                    isCustomer
                      ? 'rounded-tr-xs bg-[#DCF8C6] text-neutral-900'
                      : 'rounded-tl-xs bg-white text-neutral-800'
                  }`}
                >
                  {msg.voiceNote && (
                    <div className="mb-2 flex items-center gap-2.5 rounded-lg bg-neutral-50 border border-neutral-200/70 p-2">
                      <button
                        type="button"
                        onClick={() =>
                          handlePlayVoice(msg.id, msg.voiceNote!.transcript)
                        }
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#075E54] text-white cursor-pointer"
                        aria-label="Play voice note"
                      >
                        {playingId === msg.id ? (
                          <Pause className="h-3 w-3" />
                        ) : (
                          <Play className="h-3 w-3 ml-0.5" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-[11px] font-medium text-neutral-700">
                          <span>{msg.voiceNote.label}</span>
                          <span className="font-mono text-[10px] text-neutral-400">
                            {msg.voiceNote.duration}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-0.5 h-2.5">
                          {[40, 75, 50, 90, 60, 80, 45, 70, 95, 55, 45, 75, 60, 40].map(
                            (h, idx) => (
                              <span
                                key={idx}
                                className={`w-1 rounded-full ${
                                  playingId === msg.id
                                    ? 'bg-[#075E54] animate-pulse'
                                    : 'bg-neutral-300'
                                }`}
                                style={{ height: `${h}%` }}
                              />
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.receipt && (
                    <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-emerald-900">
                        <span className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          {msg.receipt.title}
                        </span>
                        <span className="font-mono">{msg.receipt.amount}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-emerald-700">
                        Ref: {msg.receipt.reference}
                      </p>
                    </div>
                  )}

                  <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-neutral-400">
                    <span>{msg.timestamp}</span>
                    {isCustomer && (
                      <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                    )}
                  </div>
                </div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-1.5 flex w-[86%] flex-col gap-1.5">
                    {msg.actions.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => onActionClick(action)}
                        className={`rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                          action.variant === 'momo'
                            ? 'bg-[#FFCB05] text-neutral-950 hover:bg-[#f2c000]'
                            : action.variant === 'confirm'
                            ? 'bg-[#075E54] text-white hover:bg-[#064e46]'
                            : 'border border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                        }`}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {pendingMomoPayment && (
          <div className="absolute inset-0 z-20 flex items-end bg-neutral-950/50 p-3">
            <div className="w-full rounded-2xl bg-white p-4 shadow-xl">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <span className="rounded bg-[#FFCB05] px-2 py-0.5 text-xs font-bold text-neutral-950">
                  MTN MoMo
                </span>
                <button
                  type="button"
                  onClick={onCancelMomo}
                  className="rounded-full p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Merchant</span>
                  <span className="font-medium text-neutral-900">
                    Prudential Life Ghana
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Policy</span>
                  <span className="font-mono text-neutral-900">
                    {pendingMomoPayment.policyNumber}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-neutral-100 text-sm">
                  <span className="font-medium text-neutral-700">Amount</span>
                  <span className="font-mono font-bold text-neutral-950">
                    GHS {pendingMomoPayment.amount.toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={momoProcessing}
                onClick={handleConfirmMomoClick}
                className="w-full rounded-xl bg-[#FFCB05] py-2.5 text-xs font-bold text-neutral-950 hover:bg-[#f2c000] disabled:opacity-70 cursor-pointer"
              >
                {momoProcessing
                  ? 'Processing...'
                  : `Confirm GHS ${pendingMomoPayment.amount}`}
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-neutral-200 bg-white px-3 py-2.5"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder='Type a reply (e.g. "momo", "waiting", "STOP")...'
            className="flex-1 rounded-full bg-neutral-100 px-3.5 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-300"
          />
          <button
            type="submit"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#075E54] text-white hover:bg-[#064e46] cursor-pointer"
            aria-label="Send"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      {(momoPayHref || waMeHref) && (
        <div className="flex items-center justify-between gap-2 border-t border-neutral-100 bg-neutral-50/70 px-4 py-2 text-[11px]">
          {momoPayHref ? (
            <a
              href={momoPayHref}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-neutral-700 hover:text-[#ED1B2E] transition"
            >
              Simulate 1-Tap MoMo Link →
            </a>
          ) : (
            <span />
          )}
          {waMeHref && (
            <a
              href={waMeHref}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#075E54] hover:underline"
            >
              Open in WhatsApp →
            </a>
          )}
        </div>
      )}
    </div>
  )
}
