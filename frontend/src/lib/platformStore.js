// lib/platformStore.js
// NetFlow has no tenant collection yet, so organizations and plans that the
// Platform Super Admin creates or edits live here and are mirrored into
// localStorage so the work survives a refresh. Mutators are deliberately shaped
// like API calls (id + patch in, updated record out) so swapping in real
// endpoints later only means changing the bodies of these functions.

import { useSyncExternalStore } from 'react'
import { ORGANIZATIONS, PLAN_CATALOG, PLANS, ORG_TINTS, initialsFor } from './platformData'

const STORAGE_KEY = 'netflow.platform.v2'

// Plan allowances and tenant usage changed in v2. A v1 snapshot would pin the
// old, much tighter limits, so it's dropped rather than migrated.
const LEGACY_STORAGE_KEYS = ['netflow.platform.v1']

// The plan this NetFlow workspace itself runs on. Its limits are what the Forms,
// Workflows and Users screens enforce, so changing it here changes what the
// people using the app are allowed to create. Enterprise by default so a fully
// seeded workspace is never capped out of the box.
const DEFAULT_WORKSPACE_PLAN = PLANS.ENTERPRISE

// How long a new tenant's subscription runs for: trials get a fortnight to make
// up their mind, paying tenants bill annually.
const TRIAL_DAYS = 14
const TERM_MONTHS = 12

const clone = (value) => JSON.parse(JSON.stringify(value))

function seed() {
  return {
    orgs: clone(ORGANIZATIONS),
    // Org counts and MRR per plan are derived from the live tenant list, so they
    // are not stored on the plan record where they would go stale after an edit.
    plans: clone(PLAN_CATALOG).map((plan) => {
      const next = { ...plan }
      delete next.orgs
      return next
    }),
    subscription: { planName: DEFAULT_WORKSPACE_PLAN },
  }
}

function load() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key)
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seed()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed?.orgs) || !Array.isArray(parsed?.plans)) return seed()
    const base = seed()
    // Merge over the seed so state saved before a field existed still loads.
    return {
      ...base,
      ...parsed,
      orgs: parsed.orgs.map((org) => backfillOrg(org, base.orgs)),
      subscription: parsed.subscription || { planName: DEFAULT_WORKSPACE_PLAN },
    }
  } catch {
    return seed()
  }
}

// Snapshots saved before subscription end dates existed would leave those
// tenants with nothing to count down, so borrow the seeded date where the org is
// one of the originals and fall back to a fresh term for anything hand-created.
function backfillOrg(org, seeded) {
  if (org.renewsOn) return org
  const original = seeded.find((o) => o.id === org.id)
  return { ...org, renewsOn: original?.renewsOn || defaultTermEnd(org.status) }
}

// Declared as a function (not a const arrow) because load() runs above it.
function defaultTermEnd(status) {
  const end = new Date()
  end.setHours(0, 0, 0, 0)
  if (status === 'Trial') end.setDate(end.getDate() + TRIAL_DAYS)
  else end.setMonth(end.getMonth() + TERM_MONTHS)
  return end.toISOString()
}

let state = load()
const listeners = new Set()

function commit(next) {
  state = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private browsing or a full quota shouldn't break the UI — the change
    // still applies for this session.
  }
  for (const listener of listeners) listener()
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const findOrg = (id) => state.orgs.find((o) => o.id === id)

// "Acme Corp" → "acme-corp", with a counter if that id is taken.
function uniqueId(name) {
  const base = (name || 'org')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'org'
  if (!findOrg(base)) return base
  let n = 2
  while (findOrg(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

const today = () =>
  new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

const priceOf = (planName) => state.plans.find((p) => p.name === planName)?.price ?? 0

// A date input hands back 'YYYY-MM-DD'; store the midnight ISO string the
// renewal countdown expects, ignoring anything unparseable. Built from local
// components because that format otherwise parses as UTC midnight, which lands
// on the previous day for anyone west of Greenwich.
const toTermEnd = (value) => {
  if (!value) return null
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const date = parts ? new Date(+parts[1], +parts[2] - 1, +parts[3]) : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  date.setHours(0, 0, 0, 0)
  return date.toISOString()
}

const mapOrg = (id, updater) =>
  commit({ ...state, orgs: state.orgs.map((o) => (o.id === id ? updater(o) : o)) })

export const platformStore = {
  subscribe,
  getOrgs: () => state.orgs,
  getPlans: () => state.plans,
  getOrg: (id) => findOrg(id),
  getSubscription: () => state.subscription,

  // Moves this workspace onto another tier, which immediately tightens or
  // loosens the form/workflow/seat caps everyone in the app is held to.
  setWorkspacePlan(planName) {
    commit({ ...state, subscription: { ...state.subscription, planName } })
    return state.subscription
  },

  createOrg({ name, adminName, adminEmail, plan, status = 'Trial', users = 0, renewsOn }) {
    const id = uniqueId(name)
    const org = {
      id,
      name: name.trim(),
      initials: initialsFor(name),
      tint: ORG_TINTS[state.orgs.length % ORG_TINTS.length],
      owner: adminName.trim(),
      ownerEmail: adminEmail.trim().toLowerCase(),
      plan,
      users: Number(users) || 0,
      mrr: priceOf(plan),
      status,
      created: today(),
      lastActive: 'Just now',
      renewsOn: toTermEnd(renewsOn) || defaultTermEnd(status),
      healthScore: 100,
      usage: { forms: 0, workflows: 0, requests: 0, storageGb: 0 },
      admins: [
        {
          id: `${id}-a1`,
          name: adminName.trim(),
          email: adminEmail.trim().toLowerCase(),
          initials: initialsFor(adminName),
          isPrimary: true,
          // A brand-new tenant's admin hasn't accepted their invite yet.
          status: 'Invited',
          lastActive: '—',
        },
      ],
    }
    commit({ ...state, orgs: [org, ...state.orgs] })
    return org
  },

  updateOrg(id, { name, plan, status, users, renewsOn }) {
    mapOrg(id, (o) => ({
      ...o,
      name: name?.trim() || o.name,
      initials: name?.trim() ? initialsFor(name) : o.initials,
      plan: plan || o.plan,
      status: status || o.status,
      users: users === undefined ? o.users : Number(users) || 0,
      renewsOn: toTermEnd(renewsOn) || o.renewsOn,
      // Moving a tenant onto a different tier settles whatever change they asked for.
      planChange: plan && plan !== o.plan ? undefined : o.planChange,
    }))
    return findOrg(id)
  },

  // Extends the subscription by a whole number of months. Counted from the
  // current end date while the term is still live so no paid days are lost, and
  // from today once it has lapsed.
  renewOrg(id, months = TERM_MONTHS) {
    const org = findOrg(id)
    if (!org) return null

    const now = new Date()
    now.setHours(0, 0, 0, 0)
    const current = org.renewsOn ? new Date(org.renewsOn) : now
    const from = Number.isNaN(current.getTime()) || current < now ? now : current
    const end = new Date(from)
    end.setHours(0, 0, 0, 0)
    end.setMonth(end.getMonth() + months)

    mapOrg(id, (o) => ({
      ...o,
      renewsOn: end.toISOString(),
      // Paying for a term converts a trial into a real subscription. Every other
      // status is left alone — a suspension is a deliberate platform decision,
      // not something a payment should quietly undo.
      status: o.status === 'Trial' ? 'Active' : o.status,
    }))
    return findOrg(id)
  },

  setOrgStatus(id, status) {
    mapOrg(id, (o) => ({ ...o, status }))
    return findOrg(id)
  },

  inviteAdmin(orgId, { name, email }) {
    const org = findOrg(orgId)
    if (!org) return null
    const clean = email.trim().toLowerCase()
    if (org.admins.some((a) => a.email === clean)) {
      throw new Error('That email is already an admin of this organization.')
    }
    const admin = {
      id: `${orgId}-a${Date.now()}`,
      name: name.trim(),
      email: clean,
      initials: initialsFor(name),
      isPrimary: false,
      status: 'Invited',
      lastActive: '—',
    }
    mapOrg(orgId, (o) => ({ ...o, admins: [...o.admins, admin] }))
    return admin
  },

  // Hands the primary seat to someone new. An existing admin is promoted in
  // place; an unknown email is added as an invited admin. The previous primary
  // stays on as a regular admin so the org is never left without cover.
  changePrimaryAdmin(orgId, { name, email }) {
    const org = findOrg(orgId)
    if (!org) return null
    const clean = email.trim().toLowerCase()
    const existing = org.admins.find((a) => a.email === clean)

    const demoted = org.admins.map((a) => ({ ...a, isPrimary: false }))
    const admins = existing
      ? demoted.map((a) => (a.email === clean ? { ...a, isPrimary: true, name: name.trim() || a.name } : a))
      : [
          ...demoted,
          {
            id: `${orgId}-a${Date.now()}`,
            name: name.trim(),
            email: clean,
            initials: initialsFor(name),
            isPrimary: true,
            status: 'Invited',
            lastActive: '—',
          },
        ]

    const primary = admins.find((a) => a.isPrimary)
    mapOrg(orgId, (o) => ({ ...o, admins, owner: primary.name, ownerEmail: primary.email }))
    return primary
  },

  makePrimary(orgId, adminId) {
    const org = findOrg(orgId)
    if (!org) return null
    const admins = org.admins.map((a) => ({ ...a, isPrimary: a.id === adminId }))
    const primary = admins.find((a) => a.isPrimary)
    mapOrg(orgId, (o) => ({ ...o, admins, owner: primary.name, ownerEmail: primary.email }))
    return primary
  },

  removeAdmin(orgId, adminId) {
    const org = findOrg(orgId)
    if (!org) return
    const target = org.admins.find((a) => a.id === adminId)
    // The primary admin can't be removed outright — hand the seat over first,
    // otherwise the tenant would have no accountable owner.
    if (!target || target.isPrimary) return
    mapOrg(orgId, (o) => ({ ...o, admins: o.admins.filter((a) => a.id !== adminId) }))
  },

  resendInvite(orgId, adminId) {
    mapOrg(orgId, (o) => ({
      ...o,
      admins: o.admins.map((a) => (a.id === adminId ? { ...a, status: 'Invited', invitedAt: today() } : a)),
    }))
  },

  createPlan({ name, price, blurb, seats, features, limits }) {
    const clean = name.trim()
    if (state.plans.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('A plan with that name already exists.')
    }
    const plan = {
      name: clean,
      price: Number(price) || 0,
      blurb: blurb.trim(),
      seats: seats.trim(),
      features: features.filter((f) => f.trim()).map((f) => f.trim()),
      limits,
    }
    commit({ ...state, plans: [...state.plans, plan] })
    return plan
  },

  // Renaming a plan cascades to the tenants sitting on it so no org is left
  // pointing at a tier that no longer exists.
  updatePlan(name, { name: nextName, price, blurb, seats, features, limits, popular }) {
    const renamed = nextName?.trim() && nextName.trim() !== name ? nextName.trim() : null
    if (renamed && state.plans.some((p) => p.name.toLowerCase() === renamed.toLowerCase())) {
      throw new Error('A plan with that name already exists.')
    }
    const plans = state.plans.map((p) =>
      p.name !== name
        ? p
        : {
            ...p,
            name: renamed || p.name,
            price: price === undefined ? p.price : Number(price) || 0,
            blurb: blurb === undefined ? p.blurb : blurb.trim(),
            seats: seats === undefined ? p.seats : seats.trim(),
            features: features === undefined ? p.features : features.filter((f) => f.trim()).map((f) => f.trim()),
            limits: limits === undefined ? p.limits : limits,
            popular: popular === undefined ? p.popular : popular,
          }
    )
    const orgs = renamed ? state.orgs.map((o) => (o.plan === name ? { ...o, plan: renamed } : o)) : state.orgs
    commit({ ...state, plans, orgs })
    return plans.find((p) => p.name === (renamed || name))
  },

  removePlan(name) {
    // Refuse while tenants are still on the tier; they'd lose their entitlements.
    if (state.orgs.some((o) => o.plan === name)) {
      throw new Error('Move the organizations on this plan to another tier first.')
    }
    commit({ ...state, plans: state.plans.filter((p) => p.name !== name) })
  },

  resetDemoData() {
    commit(seed())
  },
}

export function usePlatformOrgs() {
  return useSyncExternalStore(subscribe, platformStore.getOrgs, platformStore.getOrgs)
}

export function usePlatformPlans() {
  return useSyncExternalStore(subscribe, platformStore.getPlans, platformStore.getPlans)
}

export function useWorkspaceSubscription() {
  return useSyncExternalStore(subscribe, platformStore.getSubscription, platformStore.getSubscription)
}

export function usePlatformOrg(id) {
  const orgs = usePlatformOrgs()
  return orgs.find((o) => o.id === id) || null
}

// Plan entitlements for an org, falling back to "no cap" if its tier was deleted.
export function limitsFor(org, plans) {
  return plans.find((p) => p.name === org?.plan)?.limits || { users: null, forms: null, workflows: null, storageGb: null }
}
