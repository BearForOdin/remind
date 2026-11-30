'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { SiteNavbar } from '@/components/site-navbar'
import { SiteFooter } from '@/components/site-footer'
import { Floating3DEasterEggs } from '@/components/floating-3d-easter-eggs'
import { SlxInteractiveCanvas } from '@/components/slx-interactive-canvas'
import { ArrowRight, CheckCircle2, Loader2, MailCheck } from 'lucide-react'

const BASE_SERVICE_OPTIONS = [
  'MenuView 3D (Interactive 3D Restaurant Menu & POS)',
  'AI Automated Solutions (Free Demo)',
  'AI Automated Solutions',
  '600 Cedis Business Website Promo',
  'Kiru Core Application',
  'IT & Software Solutions',
  'Web & Mobile Development',
  'Custom NFC Systems',
  'Enterprise Security Suite',
  'Data Analytics',
  'Networking Infrastructure',
  'Farming Hardware Systems',
  'Interactive Brand Experience',
  'Videography & Media',
  'Other',
]

export default function GetStartedPage() {
  const [formData, setFormData] = useState({
    companyName: '',
    contactPerson: '',
    email: '',
    phone: '',
    service: '',
    description: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const idea = params.get('idea') || ''
    if (idea) {
      setFormData((prev) => ({
        ...prev,
        service: idea,
      }))
    }
  }, [])

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const serviceOptions =
    formData.service && !BASE_SERVICE_OPTIONS.includes(formData.service)
      ? [formData.service, ...BASE_SERVICE_OPTIONS]
      : BASE_SERVICE_OPTIONS

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitting(true)
    setErrorMsg(null)

    try {
      // 1. Direct browser submission to FormSubmit AJAX endpoint (delivers user inputs to kirulabsofficial@gmail.com)
      const formSubmitPromise = fetch(
        'https://formsubmit.co/ajax/kirulabsofficial@gmail.com',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            _subject: `New KiruLabs Request: ${formData.service} (${formData.companyName})`,
            _template: 'table',
            _captcha: 'false',
            _autoresponse: `Hi ${formData.contactPerson}, thank you for contacting KiruLabs regarding ${formData.service}. Our engineering team has received your request and will contact you shortly.`,
            companyName: formData.companyName,
            contactPerson: formData.contactPerson,
            email: formData.email,
            phone: formData.phone,
            service: formData.service,
            description: formData.description || 'N/A',
          }),
        }
      ).catch(() => null)

      // 2. Server API call to trigger Resend website-themed HTML confirmation email + backup FormSubmit relay
      const apiPromise = fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      }).catch(() => null)

      await Promise.all([formSubmitPromise, apiPromise])
      setSubmitted(true)
    } catch {
      setErrorMsg('Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground transition-colors duration-300">
      <SlxInteractiveCanvas />
      <Floating3DEasterEggs />
      <SiteNavbar />

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-10">
        <section className="pt-28 sm:pt-36 pb-20">
          <div className="max-w-xl mx-auto">
            {submitted ? (
              <div className="glass-card p-7 sm:p-10 text-center space-y-5 animate-reveal-up">
                <div className="mx-auto w-11 h-11 rounded-full bg-foreground text-background flex items-center justify-center">
                  <CheckCircle2 size={20} />
                </div>

                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                    Thank you, {formData.contactPerson}.
                  </h1>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
                    We received your request and sent a confirmation to{' '}
                    <strong className="text-foreground">{formData.email}</strong>. Our team will contact you soon.
                  </p>
                </div>

                <div className="pt-2 flex justify-center">
                  <Link href="/">
                    <Button className="rounded-full bg-foreground text-background hover:bg-foreground/90 px-7">
                      Back to Home
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center mb-8 sm:mb-10 space-y-2">
                  <div className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
                    Project Inquiry
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                    Start Your Journey
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground">
                    Tell us about your company and what you&apos;re looking to achieve.
                  </p>
                </div>

                <div className="glass-card p-6 sm:p-8">
                  <form
                    action="https://formsubmit.co/kirulabsofficial@gmail.com"
                    method="POST"
                    onSubmit={handleSubmit}
                    className="space-y-5"
                  >
                    <input type="hidden" name="_subject" value="New Kirulabs Request" />
                    <input type="hidden" name="_captcha" value="false" />
                    <input type="hidden" name="_template" value="table" />

                    <div>
                      <label
                        htmlFor="companyName"
                        className="block text-xs font-medium mb-1.5 text-foreground"
                      >
                        {formData.service.toLowerCase().includes('kiru core')
                          ? 'Role Applying For / Organization *'
                          : 'Company Name *'}
                      </label>
                      <input
                        type="text"
                        id="companyName"
                        name="companyName"
                        value={formData.companyName}
                        onChange={handleChange}
                        required
                        className="w-full px-3.5 py-2.5 rounded-lg bg-secondary/40 border border-border text-foreground placeholder-muted-foreground focus:border-foreground focus:outline-none text-sm"
                        placeholder={
                          formData.service.toLowerCase().includes('kiru core')
                            ? 'e.g. Developer, Project Manager, Brand Ambassador'
                            : 'Your company name'
                        }
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contactPerson"
                        className="block text-xs font-medium mb-1.5 text-foreground"
                      >
                        Contact Person *
                      </label>
                      <input
                        type="text"
                        id="contactPerson"
                        name="contactPerson"
                        value={formData.contactPerson}
                        onChange={handleChange}
                        required
                        className="w-full px-3.5 py-2.5 rounded-lg bg-secondary/40 border border-border text-foreground placeholder-muted-foreground focus:border-foreground focus:outline-none text-sm"
                        placeholder="Your name"
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="email"
                          className="block text-xs font-medium mb-1.5 text-foreground"
                        >
                          Email Address *
                        </label>
                        <input
                          type="email"
                          id="email"
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          required
                          className="w-full px-3.5 py-2.5 rounded-lg bg-secondary/40 border border-border text-foreground placeholder-muted-foreground focus:border-foreground focus:outline-none text-sm"
                          placeholder="you@company.com"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="phone"
                          className="block text-xs font-medium mb-1.5 text-foreground"
                        >
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          id="phone"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          required
                          className="w-full px-3.5 py-2.5 rounded-lg bg-secondary/40 border border-border text-foreground placeholder-muted-foreground focus:border-foreground focus:outline-none text-sm"
                          placeholder="+233 55 123 4567"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="service"
                        className="block text-xs font-medium mb-1.5 text-foreground"
                      >
                        Service *
                      </label>
                      <select
                        id="service"
                        name="service"
                        value={formData.service}
                        onChange={handleChange}
                        required
                        className="w-full px-3.5 py-2.5 rounded-lg bg-secondary/40 border border-border text-foreground focus:border-foreground focus:outline-none text-sm"
                      >
                        <option value="">Select a service...</option>
                        {serviceOptions.map((service) => (
                          <option key={service} value={service}>
                            {service}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="description"
                        className="block text-xs font-medium mb-1.5 text-foreground"
                      >
                        Project Details (optional)
                      </label>
                      <textarea
                        id="description"
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        rows={4}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-secondary/40 border border-border text-foreground placeholder-muted-foreground focus:border-foreground focus:outline-none text-sm resize-none"
                        placeholder="Describe what you need..."
                      />
                    </div>

                    {errorMsg && (
                      <p className="text-xs text-red-500 text-center">{errorMsg}</p>
                    )}

                    <Button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-full bg-foreground text-background hover:bg-foreground/90 font-medium gap-2 py-5"
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          <span>Sending Request...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Request</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </Button>
                  </form>
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
