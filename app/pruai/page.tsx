import type { Metadata } from 'next'
import { PruAIWorkspace } from '@/components/pruai/pruai-workspace'

export const metadata: Metadata = {
  title: 'PruAI by Kirulabs — Prudential Life Ghana',
  description:
    'Interactive PruAI workspace for Prudential Life Insurance Ghana: local-language WhatsApp persistency, Agent Copilot, and fast claims verification.',
}

export default function PruAIPage() {
  return <PruAIWorkspace />
}
