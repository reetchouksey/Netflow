// lib/subscription.js
// Turns the workspace's subscription into the caps the app enforces. A plan
// grants an allowance of forms, workflows and user seats (see PLAN_CATALOG);
// once a resource is at its allowance the create paths refuse to add another
// one and point the user at their platform admin for an upgrade.
//
// Limits are enforced in the client because NetFlow has no tenant/subscription
// model server-side yet. When one lands, `useQuota` is the single place that
// needs to start reading its counts and caps from the API.

import { usePlatformPlans, useWorkspaceSubscription } from './platformStore'

const NO_LIMITS = { users: null, forms: null, workflows: null, storageGb: null }

export const RESOURCE_LABELS = {
  forms: { one: 'form', many: 'forms' },
  workflows: { one: 'workflow', many: 'workflows' },
  users: { one: 'user seat', many: 'user seats' },
}

export function useSubscription() {
  const plans = usePlatformPlans()
  const { planName } = useWorkspaceSubscription()
  const plan = plans.find((p) => p.name === planName) || plans[0] || null
  return { plan, planName: plan?.name || planName, limits: plan?.limits || NO_LIMITS }
}

// `used` is supplied by the caller because each resource counts from a different
// place (the forms store, the workflows store, the user list).
export function useQuota(resource, used) {
  const { plan, planName, limits } = useSubscription()
  const limit = limits?.[resource] ?? null
  const unlimited = limit === null || limit === undefined
  const label = RESOURCE_LABELS[resource] || { one: resource, many: resource }

  const remaining = unlimited ? Infinity : Math.max(0, limit - used)
  const percent = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100))
  const atLimit = !unlimited && used >= limit

  return {
    plan,
    planName,
    resource,
    label,
    used,
    limit,
    unlimited,
    remaining,
    percent,
    atLimit,
    // Warn once a tenant is within 20% of the cap so it isn't a surprise.
    nearLimit: !unlimited && !atLimit && percent >= 80,
    blockedMessage: unlimited
      ? ''
      : `You've used all ${limit} ${label.many} included in the ${planName} plan. Ask your platform admin to upgrade before adding another.`,
  }
}
