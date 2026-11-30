'use client'

import React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { SiteNavbar } from '@/components/site-navbar'
import { SiteFooter } from '@/components/site-footer'
import { Floating3DEasterEggs } from '@/components/floating-3d-easter-eggs'
import { SlxInteractiveCanvas } from '@/components/slx-interactive-canvas'
import { AiAutomationDemo } from '@/components/ai-automation-demo'
import { getProjectById } from '@/lib/projects-data'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react'

export default function IdeaDetailPage() {
  const params = useParams()
  const rawId = (params?.id as string) || ''
  const project = getProjectById(rawId)

  if (!project) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SiteNavbar />
        <section className="pt-36 pb-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-xl mx-auto text-center glass-card p-10 space-y-5">
            <h1 className="text-2xl font-bold text-foreground">Project Not Found</h1>
            <p className="text-muted-foreground text-sm">
              The project you are looking for could not be found.
            </p>
            <Link href="/ideas">
              <Button className="rounded-full bg-foreground text-background hover:bg-foreground/90">
                Back to Projects
              </Button>
            </Link>
          </div>
        </section>
        <SiteFooter />
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground transition-colors duration-300">
      <SlxInteractiveCanvas />
      <Floating3DEasterEggs />
      <SiteNavbar />

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-10">
        <section className="pt-28 sm:pt-32 pb-8">
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="flex items-center justify-between">
              <Link
                href="/ideas"
                className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft size={16} />
                Back to Projects
              </Link>

              {project.externalUrl ? (
                <a
                  href={project.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    size="sm"
                    className="rounded-full bg-foreground text-background hover:bg-foreground/90 font-medium gap-1.5"
                  >
                    {project.externalLabel
                      ? `Watch ${project.externalLabel}`
                      : `Visit ${project.title}`}
                    <ArrowUpRight size={14} />
                  </Button>
                </a>
              ) : (
                <Link href={`/get-started?idea=${encodeURIComponent(project.title)}`}>
                  <Button
                    size="sm"
                    className="rounded-full bg-foreground text-background hover:bg-foreground/90 font-medium gap-1.5"
                  >
                    Get Started
                    <ArrowRight size={14} />
                  </Button>
                </Link>
              )}
            </div>

            {project.id === 'ai-automated-solutions' ? (
              <AiAutomationDemo />
            ) : (
              <div className="glass-card p-7 sm:p-10 space-y-5">
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  {project.category}
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                  {project.title}
                </h1>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {project.longDescription}
                </p>

                {project.youtubeEmbedId && (
                  <div className="pt-2">
                    <div className="relative w-full overflow-hidden rounded-xl border border-border aspect-video bg-black">
                      <iframe
                        src={`https://www.youtube.com/embed/${project.youtubeEmbedId}`}
                        title={`${project.title} Demo Video`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        loading="lazy"
                        className="absolute inset-0 h-full w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="py-6">
          <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-6">
            <div className="glass-card p-6 sm:p-7 space-y-4">
              <h2 className="text-lg font-semibold text-foreground">Key Features</h2>
              <div className="space-y-3">
                {project.features.map((feature, index) => (
                  <div key={index} className="flex items-start gap-2.5">
                    <CheckCircle2 className="text-foreground shrink-0 mt-0.5" size={16} />
                    <p className="text-sm text-muted-foreground">{feature}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card p-6 sm:p-7 space-y-4">
              <h2 className="text-lg font-semibold text-foreground">Benefits</h2>
              <div className="space-y-3">
                {project.benefits.map((benefit, index) => (
                  <div key={index} className="flex items-start gap-2.5">
                    <CheckCircle2 className="text-foreground shrink-0 mt-0.5" size={16} />
                    <p className="text-sm text-muted-foreground">{benefit}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 pb-20">
          <div className="max-w-4xl mx-auto">
            <div className="glass-card text-center space-y-5 p-8 sm:p-10">
              <h2 className="text-2xl font-bold text-foreground">
                Interested in {project.title}?
              </h2>
              <p className="text-sm text-muted-foreground max-w-xl mx-auto">
                Get in touch with our team to discuss how we can deploy or customize this solution for your organization.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {project.externalUrl && (
                  <a
                    href={project.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button className="rounded-full bg-foreground text-background hover:bg-foreground/90 font-medium gap-1.5 px-6">
                      {project.externalLabel
                        ? `Watch ${project.externalLabel}`
                        : `Visit ${project.title}`}
                      <ArrowUpRight size={16} />
                    </Button>
                  </a>
                )}
                <Link href={`/get-started?idea=${encodeURIComponent(project.title)}`}>
                  <Button
                    variant={project.externalUrl ? 'glass' : 'default'}
                    className="rounded-full gap-1.5 px-6"
                  >
                    Get Started
                    <ArrowRight size={16} />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
