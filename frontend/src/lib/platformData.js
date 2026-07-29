// lib/platformData.js
// Tenant-level demo data for the Platform Super Admin area. The platform tier
// sits above individual organizations, and NetFlow has no tenant collection
// yet, so these figures are self-consistent rather than fetched: per-org users
// sum to PLATFORM_KPIS.users, per-org MRR sums to totalMrr, and arr = mrr * 12.

export const PLANS = Object.freeze({
  ENTERPRISE: 'Enterprise',
  SCALE: 'Scale',
  GROWTH: 'Growth',
  STARTER: 'Starter',
})

// Tone per plan so badges stay consistent across every platform screen.
export const PLAN_TONE = Object.freeze({
  [PLANS.ENTERPRISE]: 'bg-violet-50 text-violet-700 border-violet-200',
  [PLANS.SCALE]: 'bg-blue-50 text-blue-700 border-blue-200',
  [PLANS.GROWTH]: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  [PLANS.STARTER]: 'bg-gray-100 text-gray-600 border-gray-200',
})

// Plans the Platform Super Admin adds have no preset tone, so fall back to grey.
export const planTone = (name) => PLAN_TONE[name] || 'bg-gray-100 text-gray-600 border-gray-200'

// Avatar tints cycle by creation order so new orgs don't all look alike.
export const ORG_TINTS = [
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-700',
  'bg-violet-100 text-violet-700',
]

// "Acme Corporation" → "AC", "Globex" → "G".
export const initialsFor = (name) =>
  (name || '')
    .trim()
    .split(/\s+/)
    .map((word) => word[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase()

// Subscription end dates are generated relative to today rather than hardcoded,
// so the renewal countdowns always show a realistic spread however long the demo
// data sits around: Globex and Umbrella fall inside the warning window, Initech
// has already lapsed (part of why it is suspended), and the rest have months to
// run. Midnight-anchored ISO strings so a whole number of days always separates
// them from today.
const inDays = (days) => {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.toISOString()
}

// `admins` is the org's administrator list — the first entry is the primary
// admin (the account the platform holds responsible for the tenant). `usage`
// drives the quota rings on the org detail page; limits come from the plan.
// `renewsOn` is when its subscription lapses.
//
// Only two tenants are deliberately maxed out, so the platform views have a
// realistic mix rather than a wall of red: Globex has used every form its Growth
// plan allows (hence its upgrade request) and suspended Initech has used every
// workflow on Scale. Hooli is close on storage; the rest have room to spare.
export const ORGANIZATIONS = [
  {
    id: 'acme',
    name: 'Acme Corporation',
    initials: 'AC',
    tint: 'bg-indigo-100 text-indigo-700',
    owner: 'Jane Cooper',
    ownerEmail: 'jane@acme.com',
    plan: PLANS.ENTERPRISE,
    users: 320,
    mrr: 4200,
    status: 'Active',
    created: '19 Jan 2026',
    lastActive: '20m ago',
    renewsOn: inDays(142),
    healthScore: 94,
    usage: { forms: 128, workflows: 62, requests: 4820, storageGb: 24.1 },
    admins: [
      { id: 'acme-a1', name: 'Jane Cooper', email: 'jane@acme.com', initials: 'JC', isPrimary: true, status: 'Active', lastActive: '20m ago' },
      { id: 'acme-a2', name: 'Derek Shaw', email: 'derek@acme.com', initials: 'DS', isPrimary: false, status: 'Active', lastActive: '2h ago' },
    ],
  },
  {
    id: 'globex',
    name: 'Globex',
    initials: 'G',
    tint: 'bg-emerald-100 text-emerald-700',
    owner: 'Cody Fisher',
    ownerEmail: 'cody@globex.com',
    plan: PLANS.GROWTH,
    users: 262,
    mrr: 1800,
    status: 'Active',
    created: '30 Mar 2026',
    lastActive: '1d ago',
    renewsOn: inDays(9),
    planChange: 'upgrade',
    healthScore: 88,
    // Every form the Growth plan allows is in use — the reason for the upgrade request.
    usage: { forms: 50, workflows: 19, requests: 1960, storageGb: 9.4 },
    admins: [
      { id: 'globex-a1', name: 'Cody Fisher', email: 'cody@globex.com', initials: 'CF', isPrimary: true, status: 'Active', lastActive: '1d ago' },
    ],
  },
  {
    id: 'initech',
    name: 'Initech',
    initials: 'I',
    tint: 'bg-amber-100 text-amber-700',
    owner: 'Robert Vance',
    ownerEmail: 'robert@initech.com',
    plan: PLANS.SCALE,
    users: 188,
    mrr: 600,
    status: 'Suspended',
    created: '11 Feb 2026',
    lastActive: '12d ago',
    // Lapsed rather than merely expiring — its invoice is the overdue one.
    renewsOn: inDays(-4),
    healthScore: 61,
    // Out of workflows on Scale, which is part of why it stalled.
    usage: { forms: 61, workflows: 100, requests: 1140, storageGb: 6.2 },
    admins: [
      { id: 'initech-a1', name: 'Robert Vance', email: 'robert@initech.com', initials: 'RV', isPrimary: true, status: 'Suspended', lastActive: '12d ago' },
    ],
  },
  {
    id: 'hooli',
    name: 'Hooli',
    initials: 'H',
    tint: 'bg-rose-100 text-rose-700',
    owner: 'Priya Nair',
    ownerEmail: 'priya@hooli.com',
    plan: PLANS.ENTERPRISE,
    users: 274,
    mrr: 2100,
    status: 'Active',
    created: '04 Dec 2025',
    lastActive: '3h ago',
    renewsOn: inDays(58),
    planChange: 'upgrade',
    healthScore: 79,
    // Approaching its storage ceiling — the "Storage at 92%" attention item.
    usage: { forms: 212, workflows: 88, requests: 3970, storageGb: 920 },
    admins: [
      { id: 'hooli-a1', name: 'Priya Nair', email: 'priya@hooli.com', initials: 'PN', isPrimary: true, status: 'Active', lastActive: '3h ago' },
      { id: 'hooli-a2', name: 'Aditi Rao', email: 'aditi@hooli.com', initials: 'AR', isPrimary: false, status: 'Invited', lastActive: '—' },
    ],
  },
  {
    id: 'umbrella',
    name: 'Umbrella Group',
    initials: 'UG',
    tint: 'bg-cyan-100 text-cyan-700',
    owner: 'Marcus Hale',
    ownerEmail: 'marcus@umbrella.com',
    plan: PLANS.GROWTH,
    users: 215,
    mrr: 1200,
    status: 'Trial',
    created: '22 Jun 2026',
    lastActive: '5h ago',
    // Trial running out — the dashboard's "renewal due" attention item.
    renewsOn: inDays(4),
    healthScore: 83,
    usage: { forms: 27, workflows: 12, requests: 640, storageGb: 3.8 },
    admins: [
      { id: 'umbrella-a1', name: 'Marcus Hale', email: 'marcus@umbrella.com', initials: 'MH', isPrimary: true, status: 'Active', lastActive: '5h ago' },
    ],
  },
  {
    id: 'soylent',
    name: 'Soylent Industries',
    initials: 'SI',
    tint: 'bg-violet-100 text-violet-700',
    owner: 'Dana Whitfield',
    ownerEmail: 'dana@soylent.com',
    plan: PLANS.SCALE,
    users: 144,
    mrr: 900,
    status: 'Active',
    created: '08 May 2026',
    lastActive: '2d ago',
    renewsOn: inDays(27),
    planChange: 'downgrade',
    healthScore: 72,
    usage: { forms: 44, workflows: 21, requests: 890, storageGb: 5.1 },
    admins: [
      { id: 'soylent-a1', name: 'Dana Whitfield', email: 'dana@soylent.com', initials: 'DW', isPrimary: true, status: 'Active', lastActive: '2d ago' },
    ],
  },
]

// How close a subscription has to be to lapsing before the platform starts
// counting down the days instead of just showing the end date.
export const RENEWAL_WARNING_DAYS = 10

const dayLabel = (n) => `${n} ${n === 1 ? 'day' : 'days'}`

// Everything the UI needs to describe where a tenant sits in its billing term.
// `daysLeft` is whole days from today, so 0 means the subscription ends tonight
// and a negative number means it already lapsed.
export function renewalInfo(org, warningDays = RENEWAL_WARNING_DAYS) {
  if (!org?.renewsOn) return null

  const ends = new Date(org.renewsOn)
  if (Number.isNaN(ends.getTime())) return null
  ends.setHours(0, 0, 0, 0)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const daysLeft = Math.round((ends - today) / 86_400_000)

  const expired = daysLeft < 0
  const expiring = !expired && daysLeft <= warningDays
  // The last few days read as critical rather than as a gentle heads-up.
  const urgent = expired || daysLeft <= 3

  return {
    date: ends,
    dateLabel: ends.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    daysLeft,
    expired,
    expiring,
    urgent,
    label: expired
      ? `Expired ${dayLabel(Math.abs(daysLeft))} ago`
      : daysLeft === 0
        ? 'Ends today'
        : `${dayLabel(daysLeft)} left`,
    badge: urgent
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : expiring
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-gray-100 text-gray-600 border-gray-200',
    text: urgent ? 'text-rose-600' : expiring ? 'text-amber-600' : 'text-gray-500 dark:text-slate-400',
  }
}

// Tenants whose term ends inside the warning window, soonest first, with the
// already-lapsed ones leading since they need action most.
export const expiringOrgs = (orgs, warningDays = RENEWAL_WARNING_DAYS) =>
  orgs
    .map((org) => ({ org, renewal: renewalInfo(org, warningDays) }))
    .filter(({ renewal }) => renewal && (renewal.expiring || renewal.expired))
    .sort((a, b) => a.renewal.daysLeft - b.renewal.daysLeft)

const sum = (list, key) => list.reduce((acc, o) => acc + (o[key] || 0), 0)

export const totalMrr = sum(ORGANIZATIONS, 'mrr')
export const totalUsers = sum(ORGANIZATIONS, 'users')

export const PLATFORM_KPIS = Object.freeze({
  organizations: ORGANIZATIONS.length,
  users: totalUsers,
  workflowRuns: 4209,
  runSuccessRate: 98.2,
  mrr: totalMrr,
  arr: totalMrr * 12,
  newThisMonth: ORGANIZATIONS.filter((o) => o.created.includes('Jun 2026')).length,
  suspended: ORGANIZATIONS.filter((o) => o.status === 'Suspended').length,
  activeTrials: ORGANIZATIONS.filter((o) => o.status === 'Trial').length,
  upgradeRequests: ORGANIZATIONS.filter((o) => o.planChange === 'upgrade').length,
  downgradeRequests: ORGANIZATIONS.filter((o) => o.planChange === 'downgrade').length,
})

// 90 days of run volume ending today, so the dashboard's range picker always has
// enough history to slice for 7, 30 or 90 days. Deterministic (no Math.random)
// so the bars don't reshuffle on every render: a broad seasonal arc, a small
// three-day rhythm, and quieter weekends.
export const ACTIVITY_DAYS = 90

export const ACTIVITY_SERIES = Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - (ACTIVITY_DAYS - 1 - i))

  const arc = Math.sin((i / (ACTIVITY_DAYS - 1)) * Math.PI * 2 - Math.PI / 2)
  const weekend = date.getDay() === 0 || date.getDay() === 6
  const started = Math.round((620 + arc * 180 + (i % 3) * 24) * (weekend ? 0.45 : 1))
  const failed = Math.round(started * (0.06 + (i % 5) * 0.004))

  return {
    day: i,
    date: date.toISOString(),
    label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    started,
    completed: started - failed,
    failed,
    // Runs take longer on the days more of them fail.
    avgMinutes: Math.round(150 + (failed / Math.max(started, 1)) * 900 + (i % 4) * 8),
  }
})

// 234 → "3h 54m"
export const formatMinutes = (mins) => {
  const total = Math.round(mins)
  const h = Math.floor(total / 60)
  const m = total % 60
  return h ? `${h}h ${m}m` : `${m}m`
}

// Legend figures for whichever slice of ACTIVITY_SERIES is on screen, so the
// totals always describe the range the viewer picked.
export function summarizeActivity(series) {
  if (!series.length) return { started: 0, completed: 0, failed: 0, avgCompletion: '—' }
  const started = series.reduce((acc, d) => acc + d.started, 0)
  const failed = series.reduce((acc, d) => acc + d.failed, 0)
  const avg = series.reduce((acc, d) => acc + d.avgMinutes, 0) / series.length
  return { started, completed: started - failed, failed, avgCompletion: formatMinutes(avg) }
}

export const SYSTEM_HEALTH = Object.freeze({
  status: 'Degraded',
  metrics: [
    { label: 'API uptime', value: '99.98%', percent: 99.98, tone: 'emerald' },
    { label: 'Error rate', value: '0.12%', percent: 12, tone: 'violet' },
    { label: 'Queue backlog', value: '340 jobs', percent: 34, tone: 'amber' },
    { label: 'Storage used', value: '62%', percent: 62, tone: 'emerald' },
  ],
})

// Monthly MRR for the current calendar year only — January through the month
// we're in — ending at the live total. Keeping it to this year means the revenue
// chart's month pickers list a handful of relevant months instead of years of
// history nobody scrolls through. Back-cast at a steady growth rate with a
// slight wobble, and deterministic so the line is stable between renders.
const MRR_YEAR = new Date().getFullYear()

export const MRR_MONTHS = new Date().getMonth() + 1

export const MRR_SERIES = Array.from({ length: MRR_MONTHS }, (_, i) => {
  const date = new Date(MRR_YEAR, i, 1)

  const monthsAgo = MRR_MONTHS - 1 - i
  const backCast = (totalMrr / 1.045 ** monthsAgo) * (1 + Math.sin(i * 1.1) * 0.012)

  return {
    key: `${MRR_YEAR}-${String(i + 1).padStart(2, '0')}`,
    month: date.toLocaleDateString('en-GB', { month: 'short' }),
    year: MRR_YEAR,
    label: date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
    // The latest month is the live total; earlier months round to a tidy figure.
    value: monthsAgo === 0 ? totalMrr : Math.round(backCast / 50) * 50,
  }
})

// Percentage change across whatever span of months is on screen.
export function mrrGrowthPct(series) {
  if (series.length < 2 || !series[0].value) return 0
  return Math.round(((series.at(-1).value - series[0].value) / series[0].value) * 100)
}

// The renewal line reads off the tenant's own end date so the dashboard and the
// organization pages never disagree about how long it has left.
const umbrellaRenewal = renewalInfo(ORGANIZATIONS.find((o) => o.id === 'umbrella'))

export const NEEDS_ATTENTION = [
  { id: 'initech', org: 'Initech', detail: 'Health score 61 — at risk', severity: 'High' },
  { id: 'soylent', org: 'Soylent Industries', detail: 'Payment failed', severity: 'High' },
  { id: 'hooli', org: 'Hooli', detail: 'Storage at 92%', severity: 'Medium' },
  {
    id: 'umbrella',
    org: 'Umbrella Group',
    detail: `Renewal due in ${umbrellaRenewal?.daysLeft ?? 0} days`,
    severity: 'Low',
  },
]

export const SEVERITY_TONE = Object.freeze({
  High: 'bg-rose-50 text-rose-600',
  Medium: 'bg-amber-50 text-amber-600',
  Low: 'bg-gray-100 text-gray-500',
})

export const PENDING_APPROVALS = [
  { id: 'globex-signup', org: 'Globex Inc', kind: 'signup review', age: '3h ago', tone: 'bg-emerald-50 text-emerald-600' },
  { id: 'wayne-kyc', org: 'Wayne Enterprises', kind: 'KYC', age: '6h ago', tone: 'bg-blue-50 text-blue-600' },
  { id: 'stark-upgrade', org: 'Stark Industries', kind: 'plan upgrade', age: '1d ago', tone: 'bg-violet-50 text-violet-600' },
]

// `limits` are the entitlements the plan grants. `null` means unlimited, which
// the quota meters render as "no cap" rather than a percentage.
export const PLAN_CATALOG = [
  {
    name: PLANS.STARTER,
    price: 0,
    blurb: 'For small teams piloting approval workflows.',
    seats: 'Up to 10 users',
    features: ['3 active workflows', 'Email notifications', 'Community support'],
    limits: { users: 10, forms: 5, workflows: 3, storageGb: 5 },
    orgs: 0,
  },
  {
    name: PLANS.GROWTH,
    price: 600,
    blurb: 'For growing departments running recurring approvals.',
    seats: 'Up to 300 users',
    features: ['Unlimited workflows', 'Analytics dashboard', 'SLA escalation', 'Email support'],
    limits: { users: 300, forms: 50, workflows: 25, storageGb: 50 },
    orgs: ORGANIZATIONS.filter((o) => o.plan === PLANS.GROWTH).length,
  },
  {
    name: PLANS.SCALE,
    price: 900,
    blurb: 'For multi-department organizations with routing rules.',
    seats: 'Up to 750 users',
    features: ['Delegation of authority', 'Custom form logic', 'Audit log export', 'Priority support'],
    limits: { users: 750, forms: 150, workflows: 100, storageGb: 200 },
    orgs: ORGANIZATIONS.filter((o) => o.plan === PLANS.SCALE).length,
    popular: true,
  },
  {
    name: PLANS.ENTERPRISE,
    price: 2100,
    blurb: 'For enterprises needing SSO, residency and a dedicated CSM.',
    seats: 'Unlimited users',
    features: ['SSO / SAML', 'Data residency', 'Dedicated CSM', 'Custom integrations', '99.9% uptime SLA'],
    // Deliberately generous: this is the tier a full production workspace runs
    // on, so its allowances sit well clear of real usage.
    limits: { users: null, forms: 1000, workflows: 1000, storageGb: 1000 },
    orgs: ORGANIZATIONS.filter((o) => o.plan === PLANS.ENTERPRISE).length,
  },
]

export const INVOICES = [
  { id: 'INV-2026-0148', org: 'Acme Corporation', amount: 4200, issued: '01 Jul 2026', due: '15 Jul 2026', status: 'Paid' },
  { id: 'INV-2026-0147', org: 'Hooli', amount: 2100, issued: '01 Jul 2026', due: '15 Jul 2026', status: 'Paid' },
  { id: 'INV-2026-0146', org: 'Globex', amount: 1800, issued: '01 Jul 2026', due: '15 Jul 2026', status: 'Paid' },
  { id: 'INV-2026-0145', org: 'Umbrella Group', amount: 1200, issued: '01 Jul 2026', due: '15 Jul 2026', status: 'Open' },
  { id: 'INV-2026-0144', org: 'Soylent Industries', amount: 900, issued: '01 Jul 2026', due: '15 Jul 2026', status: 'Failed' },
  { id: 'INV-2026-0143', org: 'Initech', amount: 600, issued: '01 Jul 2026', due: '15 Jul 2026', status: 'Overdue' },
]

export const INVOICE_TONE = Object.freeze({
  Paid: 'bg-emerald-50 text-emerald-700',
  Open: 'bg-blue-50 text-blue-700',
  Failed: 'bg-rose-50 text-rose-700',
  Overdue: 'bg-amber-50 text-amber-700',
})

export const ORG_STATUS_TONE = Object.freeze({
  Active: 'text-emerald-600',
  Trial: 'text-blue-600',
  Suspended: 'text-rose-600',
})

// $10,800 → "$10.8k"; $129,600 → "$129.6k". Keeps one decimal like the design.
export function money(value, { compact = false } = {}) {
  if (compact && Math.abs(value) >= 1000) {
    const k = value / 1000
    return `$${(Math.round(k * 10) / 10).toFixed(1).replace(/\.0$/, '')}k`
  }
  return `$${value.toLocaleString('en-US')}`
}
