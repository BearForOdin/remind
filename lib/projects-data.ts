export interface ProjectItem {
  id: string
  numericId?: number
  title: string
  subtitle: string
  category: string
  status?: 'Live Product' | 'Active Build' | 'Enterprise Solution'
  featured?: boolean
  externalUrl?: string
  externalLabel?: string
  youtubeEmbedId?: string
  ctaUrl?: string
  ctaLabel?: string
  description: string
  longDescription: string
  image?: string
  iconName:
    | 'sparkles'
    | 'globe'
    | 'map-pin'
    | 'database'
    | 'palette'
    | 'cpu'
    | 'shield'
    | 'network'
    | 'sprout'
    | 'cloud'
    | 'smartphone'
    | 'code'
    | 'video'
  accent: string
  metrics: { label: string; value: string }[]
  features: string[]
  benefits: string[]
}

export const PROJECTS: ProjectItem[] = [
  {
    id: 'siesie-app',
    numericId: 0,
    title: 'siesie.app',
    subtitle: 'Verified Home & Business Services Marketplace',
    category: 'Flagship Platform',
    status: 'Live Product',
    featured: true,
    externalUrl: 'https://siesie.app',
    description:
      'Verified home and business services marketplace in Ghana with upfront pricing and Mobile Money escrow.',
    longDescription:
      'Built and operated by Kirulabs (Dekiru Company Limited), siesie.app ("Siesie" means to fix, arrange, and put in order in Twi) solves the trust deficit in everyday maintenance and trade services. Whether booking plumbing, electrical engineering, deep cleaning, carpentry, or tiling, customers get transparent upfront quotes while payments are held safely in escrow and released to the professional’s Mobile Money (MoMo) or bank account only after job completion.',
    image: '/sc4.jpg',
    iconName: 'sparkles',
    accent: 'from-zinc-900 to-zinc-700',
    metrics: [
      { label: 'Coverage', value: 'Accra • Tema • Kumasi' },
      { label: 'Payment Safety', value: '100% Escrow Protected' },
      { label: 'Professionals', value: 'ID-Verified Vetting' },
    ],
    features: [
      'Strict National ID & Background Verification for Service Pros',
      'Automated Escrow Engine with Mobile Money (MoMo) & Bank Payouts',
      'Transparent Upfront Quoting & Scope Agreement Before Work Begins',
      'Real-Time Booking Dispatch across Plumbing, Electrical, Cleaning & Carpentry',
      'Dispute Resolution & Quality Guarantee Workflow',
      'Mobile-First Web & App Experience Engineered for Low-Latency Networks',
    ],
    benefits: [
      'Eliminates fraud and uncompleted work with milestone escrow protection',
      'Empowers skilled Ghanaian artisans with digital visibility and instant payouts',
      'Saves households and facility managers hours of vetting and price haggling',
      'Full transaction audit trail for both residential and corporate clients',
      'Scalable marketplace architecture built by Kirulabs Core Engineering',
      'Live and actively serving customers at https://siesie.app',
    ],
  },
  {
    id: 'world-community-church',
    numericId: 1,
    title: 'World Community Church',
    subtitle: 'www.worldcommunitychurch.com • Official Digital Platform',
    category: 'Web Platform',
    status: 'Live Product',
    featured: true,
    externalUrl: 'https://www.worldcommunitychurch.com',
    description:
      'Official web platform for World Community Church International in Tantra Hills, Accra.',
    longDescription:
      'Designed and deployed by Kirulabs for World Community Church International in Tantra Hills, Accra, www.worldcommunitychurch.com delivers an inviting, fast-loading digital home for members and visitors worldwide. Built with mobile-first responsiveness, clear service schedules, leadership directories, and instant community connection.',
    image: '/sc1.jpg',
    iconName: 'globe',
    accent: 'from-zinc-900 to-zinc-700',
    metrics: [
      { label: 'Live Domain', value: 'worldcommunitychurch.com' },
      { label: 'Location', value: 'Tantra Hills, Accra' },
      { label: 'Performance', value: '99+ Mobile Speed' },
    ],
    features: [
      'Custom Responsive Design Tailored for Community & Ministry Identity',
      'Service Schedules, Location Directions & Event Announcements',
      'Fast Global CDN Hosting & SSL Security Hardening',
      'Mobile-First Navigation for Congregants on Any Device',
      'Search Engine Optimization (SEO) for Local & International Reach',
      'Direct Contact, Prayer Request & Visitor Onboarding Flows',
    ],
    benefits: [
      'Gives the organization a credible, 24/7 global digital presence',
      'Makes it effortless for new visitors to find service times and directions',
      'Loads rapidly even on mobile data networks across Ghana',
      'Showcases the quality delivered under the Kirulabs 600 Cedis Website Promo',
    ],
  },
  {
    id: 'menuview-3d',
    numericId: 3,
    title: 'MenuView 3D',
    subtitle: 'Interactive 3D Restaurant Menu & POS',
    category: '3D Menu & POS',
    status: 'Live Product',
    featured: true,
    externalUrl: 'https://youtu.be/zD1QU7p-fec',
    externalLabel: 'Demo Video',
    youtubeEmbedId: 'zD1QU7p-fec',
    description:
      'Interactive 360° 3D QR restaurant menu and live POS—letting guests explore every dish in 3D, order from their seat, and pay instantly.',
    longDescription:
      'MenuView 3D transforms traditional paper and flat PDF menus into an interactive 360° 3D QR showcase connected directly to a live Restaurant POS. Guests scan a table, VIP lounge, or room QR code with zero app downloads, inspect true-to-life 3D dishes from every angle, check out via Mobile Money, card, or cash at table, and track their order live while kitchen and floor staff manage prep stages in real time.',
    iconName: 'video',
    accent: 'from-zinc-900 to-zinc-700',
    metrics: [
      { label: 'Guest Access', value: 'Zero App Downloads' },
      { label: 'Preview', value: '360° Interactive 3D' },
      { label: 'Operations', value: 'Live Kitchen & POS' },
    ],
    features: [
      '360° Interactive 3D Dish Previews (Spin, Zoom & Inspect Real Portions)',
      'Unique Print-Ready QR Codes Tagged per Table, Patio, VIP Lounge, or Room',
      'Zero App Downloads — Instant Camera Scan on Any Smartphone',
      'Seat-Side Checkout with Mobile Money (MoMo), Card, Apple/Google Pay & Cash',
      'Live Kitchen & Restaurant POS Sync (New → Accepted → Preparing → Ready)',
      'Photorealistic 3D Studio Dish Capture & Instant Price/Specials Control',
    ],
    benefits: [
      'Lifts average order value by letting guests inspect signature dishes in 3D',
      'Speeds up table turnover during peak hours with direct seat-side ordering',
      'Eliminates menu reprinting costs—update prices or hide sold-out items in seconds',
      'Prevents order mix-ups with seat-tagged digital orders and live order tracking',
    ],
  },
  {
    id: 'ai-automated-solutions',
    numericId: 2,
    title: 'AI Automated Solutions',
    subtitle: '24/7 Autonomous Customer, Sales & Operations Agents',
    category: 'AI Automation',
    status: 'Enterprise Solution',
    featured: true,
    ctaUrl: '/get-started?idea=AI%20Automated%20Solutions%20(Free%20Demo)',
    ctaLabel: 'Free Demo',
    description:
      'Custom AI agents that automate WhatsApp & web customer support, lead qualification, invoice extraction, and internal business workflows 24/7.',
    longDescription:
      'Kirulabs designs and deploys autonomous AI workflow systems tailored to your business processes. From instant WhatsApp and website customer support to automated lead scoring, document OCR, and CRM/ERP synchronization, our AI agents eliminate repetitive manual work and respond to your customers in under a second.',
    iconName: 'cpu',
    accent: 'from-purple-600 to-zinc-900',
    metrics: [
      { label: 'Response Speed', value: '< 0.4s Instant AI' },
      { label: 'Efficiency', value: '-80% Manual Work' },
      { label: 'Availability', value: '24/7 Autonomous' },
    ],
    features: [
      '24/7 WhatsApp, Instagram & Website Customer Support AI Agents',
      'Automated Lead Triage, Qualification & Calendar Booking',
      'Invoice, Receipt & Document Vision OCR to Accounting Ledgers',
      'Custom Knowledge-Base Training on Your Business Data & SOPs',
      'Seamless Webhook & API Integration with CRM, ERP & Email',
      'Real-Time Human Hand-Off & Executive Telemetry Dashboard',
    ],
    benefits: [
      'Cuts repetitive manual admin and support workload by up to 80%',
      'Responds to leads and customers instantly at any hour of the day',
      'Eliminates costly human data-entry mistakes across operations',
      'Scales effortlessly without adding overhead headcount',
    ],
  },
]

const LEGACY_ALIASES: Record<string, string> = {
  '0': 'siesie-app',
  'siesie': 'siesie-app',
  'siesie.app': 'siesie-app',
  '1': 'world-community-church',
  'worldcommunitychurch': 'world-community-church',
  'worldcommunitychurch.com': 'world-community-church',
  '2': 'ai-automated-solutions',
  'ai-automation': 'ai-automated-solutions',
  '3': 'menuview-3d',
  'menuview': 'menuview-3d',
  'menuview3d': 'menuview-3d',
}

export function getProjectById(idOrSlug: string): ProjectItem | undefined {
  const normalized = decodeURIComponent(idOrSlug).trim().toLowerCase()
  const direct = PROJECTS.find((p) => p.id === normalized)
  if (direct) return direct

  const aliasedId = LEGACY_ALIASES[normalized]
  if (aliasedId) {
    return PROJECTS.find((p) => p.id === aliasedId)
  }
  return undefined
}
