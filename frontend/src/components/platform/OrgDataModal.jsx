// components/platform/OrgDataModal.jsx
// A tenant's numbers at a glance, opened from the "⋮" menu in the organization
// table so the Platform Super Admin can check how much of its plan an org has
// consumed without leaving the directory. Reads live from the store, so it stays
// current if the org is edited underneath it.

import { Modal, Button } from '../ui'
import RenewalBadge from './RenewalBadge'
import { ExternalLink, UserCog, Crown } from 'lucide-react'
import { ORG_STATUS_TONE, planTone, money, renewalInfo } from '../../lib/platformData'
import { usePlatformOrg, usePlatformPlans, limitsFor } from '../../lib/platformStore'

// Amber past 80%, red once the tenant can't create any more of that resource.
const toneFor = (pct) => (pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500')

function UsageRow({ label, used, limit, unit = '' }) {
  const unlimited = limit === null || limit === undefined
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100))
  const left = unlimited ? null : Math.max(0, Math.round((limit - used) * 10) / 10)

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-semibold text-gray-700 dark:text-slate-200">{label}</p>
        <p className="text-[12px] text-gray-500 dark:text-slate-400">
          <span className="font-bold text-gray-900 dark:text-slate-100">
            {used.toLocaleString('en-US')}{unit}
          </span>
          {unlimited ? ' used' : ` / ${limit.toLocaleString('en-US')}${unit}`}
        </p>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full ${unlimited ? 'bg-brand-400/40' : toneFor(pct)}`}
          style={{ width: unlimited ? '100%' : `${Math.max(pct, 2)}%` }}
        />
      </div>
      <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-1">
        {unlimited ? 'Unlimited on this plan' : `${left.toLocaleString('en-US')}${unit} left · ${pct}% used`}
      </p>
    </div>
  )
}

function Fact({ label, value }) {
  return (
    <div className="rounded-xl bg-gray-50 dark:bg-white/5 px-3 py-2.5">
      <p className="text-[15px] font-bold text-gray-900 dark:text-slate-100 leading-none">{value}</p>
      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mt-1.5">
        {label}
      </p>
    </div>
  )
}

export default function OrgDataModal({ orgId, onClose, onOpenFullPage, onManageAdmins }) {
  const org = usePlatformOrg(orgId)
  const plans = usePlatformPlans()

  if (!org) return null

  const limits = limitsFor(org, plans)
  const renewal = renewalInfo(org)
  const primary = org.admins.find((a) => a.isPrimary)

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={org.name}
      subtitle={`Owned by ${org.owner} · ${org.ownerEmail}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button icon={ExternalLink} onClick={onOpenFullPage}>Open full page</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${planTone(org.plan)}`}>
            {org.plan}
          </span>
          <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] ${ORG_STATUS_TONE[org.status]}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {org.status}
          </span>
          {renewal && (
            <span className={`text-[12px] font-medium ${renewal.expiring || renewal.expired ? renewal.text : 'text-gray-500 dark:text-slate-400'}`}>
              {renewal.expired ? 'Ended' : 'Ends'} {renewal.dateLabel}
            </span>
          )}
          <RenewalBadge renewal={renewal} />
        </div>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2.5">
            Plan usage
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
            <UsageRow label="Forms created" used={org.usage.forms} limit={limits.forms} />
            <UsageRow label="Workflows built" used={org.usage.workflows} limit={limits.workflows} />
            <UsageRow label="Licensed users" used={org.users} limit={limits.users} />
            <UsageRow label="Storage" used={org.usage.storageGb} limit={limits.storageGb} unit=" GB" />
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2">
            Account
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Fact label="Requests" value={org.usage.requests.toLocaleString('en-US')} />
            <Fact label="Health score" value={`${org.healthScore}/100`} />
            <Fact label="MRR" value={money(org.mrr)} />
            <Fact label="Created" value={org.created} />
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500">
              Administrators ({org.admins.length})
            </h3>
            <Button size="xs" variant="secondary" icon={UserCog} onClick={onManageAdmins}>
              Manage admins
            </Button>
          </div>
          <ul className="space-y-1.5">
            {org.admins.map((a) => (
              <li key={a.id} className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300 flex items-center justify-center text-[10px] font-bold shrink-0">
                  {a.initials}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[12px] font-semibold text-gray-800 dark:text-slate-200 truncate">{a.name}</span>
                    {a.id === primary?.id && <Crown className="w-3 h-3 text-brand-500 shrink-0" />}
                  </span>
                  <span className="block text-[11px] text-gray-400 dark:text-slate-500 truncate">{a.email}</span>
                </span>
                <span className="ml-auto text-[11px] text-gray-400 dark:text-slate-500 shrink-0">{a.status}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  )
}
