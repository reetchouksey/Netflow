// lib/platformNotifications.js
// The platform tier has no notifications table behind it: NetFlow's notifications
// are per-user task events, and the Platform Super Admin owns no tasks. So this
// inbox is derived from the tenant data itself — lapsed subscriptions, exhausted
// plan allowances, failed invoices and queued signups. Read state is the only
// thing persisted, keyed by each alert's stable id, which means an alert that
// stops being true (a renewed term, an upgraded plan) simply disappears instead
// of lingering as a stale row.

import { useSyncExternalStore } from 'react'
import { platformStore, limitsFor } from './platformStore'
import { INVOICES, PENDING_APPROVALS, renewalInfo } from './platformData'

const READ_KEY = 'netflow.platform.notifications.v1'

// Warn once a tenant is within this much of an allowance, matching the in-app
// quota meters so the platform sees a squeeze at the same time the tenant does.
const NEAR_LIMIT_PCT = 80

// Health scores under this are treated as a churn risk worth a nudge.
const HEALTH_FLOOR = 70

const ORGS_PATH = '/platform/organizations'
const BILLING_PATH = '/platform/billing'

// Reuses the notification types the inbox already styles, so platform alerts
// pick up the same icon and colour language as task alerts.
const DOT = {
  sla_breach: 'bg-rose-100',
  rejection: 'bg-rose-100',
  reminder: 'bg-amber-100',
  escalation: 'bg-blue-100',
  approval: 'bg-emerald-100',
  assignment: 'bg-indigo-100',
}

// Sort weight: what would cost money or block a tenant floats to the top.
const RANK = { critical: 0, warning: 1, info: 2 }

const RESOURCES = [
  { key: 'forms', label: 'forms', used: (org) => org.usage?.forms ?? 0 },
  { key: 'workflows', label: 'workflows', used: (org) => org.usage?.workflows ?? 0 },
  { key: 'users', label: 'user seats', used: (org) => org.users ?? 0 },
  { key: 'storageGb', label: 'GB of storage', used: (org) => org.usage?.storageGb ?? 0, unit: 'GB' },
]

const loadRead = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(READ_KEY))
    return new Set(Array.isArray(raw) ? raw : [])
  } catch {
    return new Set()
  }
}

const readIds = loadRead()

const persistRead = () => {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...readIds]))
  } catch {
    // Private browsing shouldn't break the inbox — read state just won't survive.
  }
}

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`

function alertsFor(org, plans) {
  const out = []
  const renewal = renewalInfo(org)

  if (renewal?.expired) {
    out.push({
      id: `renewal-expired-${org.id}`,
      tier: 'critical',
      type: 'sla_breach',
      title: 'Subscription lapsed',
      message: `${org.name}'s subscription ended ${days(Math.abs(renewal.daysLeft))} ago (${renewal.dateLabel}) — renew it or the workspace stays locked.`,
      time: 'Today',
      to: ORGS_PATH,
    })
  } else if (renewal?.expiring) {
    const term = org.status === 'Trial' ? 'trial' : 'subscription'
    out.push({
      id: `renewal-due-${org.id}`,
      tier: renewal.urgent ? 'critical' : 'warning',
      type: 'reminder',
      title: 'Renewal due',
      message: `${org.name}'s ${term} ends ${
        renewal.daysLeft === 0 ? 'today' : `in ${days(renewal.daysLeft)}`
      } (${renewal.dateLabel}).`,
      time: 'Today',
      to: ORGS_PATH,
    })
  }

  const limits = limitsFor(org, plans)
  for (const resource of RESOURCES) {
    const limit = limits?.[resource.key]
    if (limit === null || limit === undefined) continue

    const used = resource.used(org)
    const percent = limit === 0 ? 100 : Math.round((used / limit) * 100)
    const amount = `${used}${resource.unit ? ` ${resource.unit}` : ''} of ${limit}`

    if (used >= limit) {
      out.push({
        id: `limit-${org.id}-${resource.key}`,
        tier: 'critical',
        type: 'sla_breach',
        title: 'Plan limit reached',
        message: `${org.name} has used every one of the ${limit} ${resource.label} its ${org.plan} plan allows — it can't add more until the plan changes.`,
        time: 'Today',
        to: ORGS_PATH,
      })
    } else if (percent >= NEAR_LIMIT_PCT) {
      out.push({
        id: `near-limit-${org.id}-${resource.key}`,
        tier: 'warning',
        type: 'reminder',
        title: 'Approaching plan limit',
        message: `${org.name} is at ${percent}% of its ${resource.label} allowance (${amount}).`,
        time: 'Today',
        to: ORGS_PATH,
      })
    }
  }

  if (org.planChange) {
    out.push({
      id: `plan-change-${org.id}`,
      tier: 'info',
      type: 'assignment',
      title: `${org.planChange === 'upgrade' ? 'Upgrade' : 'Downgrade'} requested`,
      message: `${org.name} asked to ${org.planChange} from ${org.plan}.`,
      time: '1d ago',
      to: ORGS_PATH,
    })
  }

  if (typeof org.healthScore === 'number' && org.healthScore < HEALTH_FLOOR) {
    out.push({
      id: `health-${org.id}`,
      tier: 'warning',
      type: 'escalation',
      title: 'Tenant at risk',
      message: `${org.name}'s health score is ${org.healthScore} and it was last active ${org.lastActive}.`,
      time: '2h ago',
      to: `${ORGS_PATH}/${org.id}`,
    })
  }

  return out
}

function build() {
  const orgs = platformStore.getOrgs()
  const plans = platformStore.getPlans()

  const items = orgs.flatMap((org) => alertsFor(org, plans))

  // Only failed payments: an overdue invoice on a lapsed tenant is already
  // reported by its renewal alert, and saying it twice just pads the count.
  for (const invoice of INVOICES.filter((i) => i.status === 'Failed')) {
    items.push({
      id: `invoice-${invoice.id}`,
      tier: 'critical',
      type: 'rejection',
      title: 'Payment failed',
      message: `${invoice.org}'s invoice ${invoice.id} for $${invoice.amount.toLocaleString('en-US')} was declined.`,
      time: '1d ago',
      to: BILLING_PATH,
    })
  }

  for (const approval of PENDING_APPROVALS) {
    items.push({
      id: `approval-${approval.id}`,
      tier: 'info',
      type: 'approval',
      title: 'Waiting on you',
      message: `${approval.org} is queued for ${approval.kind}.`,
      time: approval.age,
      to: ORGS_PATH,
    })
  }

  return items
    .sort((a, b) => RANK[a.tier] - RANK[b.tier])
    .map((item) => ({
      ...item,
      source: 'platform',
      read: readIds.has(item.id),
      dotColor: DOT[item.type] || 'bg-gray-100',
    }))
}

let cache = build()
const listeners = new Set()

function rebuild() {
  cache = build()
  for (const listener of listeners) listener()
}

// Tenant edits change what's true, so the inbox tracks the platform store.
platformStore.subscribe(rebuild)

export const platformNotifications = {
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: () => cache,
  getUnreadCount: () => cache.filter((n) => !n.read).length,
  markRead(id) {
    if (readIds.has(id)) return
    readIds.add(id)
    persistRead()
    rebuild()
  },
  markAllRead() {
    for (const item of cache) readIds.add(item.id)
    persistRead()
    rebuild()
  },
}

export function usePlatformNotifications() {
  return useSyncExternalStore(
    platformNotifications.subscribe,
    platformNotifications.getSnapshot,
    platformNotifications.getSnapshot
  )
}
