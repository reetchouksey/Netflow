// components/platform/PlanDetailModal.jsx
// Everything behind a tier's row on the Plans page: the allowances it grants,
// what is included, and which tenants are actually sitting on it — so the
// Platform Super Admin can see the consequences of editing it before doing so.

import { Modal, Button, Card } from '../ui'
import RenewalBadge from './RenewalBadge'
import { Check, Pencil, ShieldCheck, Star } from 'lucide-react'
import { planTone, money, ORG_STATUS_TONE, renewalInfo } from '../../lib/platformData'

// `null` allowances mean the tier grants that resource without a ceiling.
const LIMIT_ROWS = [
  { key: 'users', label: 'User seats' },
  { key: 'forms', label: 'Forms' },
  { key: 'workflows', label: 'Workflows' },
  { key: 'storageGb', label: 'Storage', unit: ' GB' },
]

export default function PlanDetailModal({
  plan,
  stats,
  orgsOnPlan,
  sharePct,
  isWorkspacePlan,
  onClose,
  onEdit,
  onOpenOrg,
}) {
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          {plan.name} plan
          {plan.popular && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-600">
              <Star className="w-3 h-3 fill-current" />
              Most adopted
            </span>
          )}
        </span>
      }
      subtitle={plan.blurb}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button icon={Pencil} onClick={onEdit}>Edit plan</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[28px] font-bold text-gray-900 dark:text-slate-100 tracking-tight leading-none">
              {plan.price === 0 ? 'Free' : money(plan.price)}
              {plan.price > 0 && <span className="text-xs font-medium text-gray-400">/mo</span>}
            </p>
            <p className="text-[12px] text-gray-500 dark:text-slate-400 mt-1.5">{plan.seats}</p>
          </div>
          <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${planTone(plan.name)}`}>
            {plan.name}
          </span>
        </div>

        {isWorkspacePlan && (
          <Card className="p-3 border-brand-200 bg-brand-50/60 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-brand-600 mt-0.5 shrink-0" strokeWidth={2.2} />
            <p className="text-[12px] text-gray-700 dark:text-slate-200">
              This workspace runs on {plan.name}, so these allowances are what the Forms, Workflows and User
              Management screens hold everyone here to.
            </p>
          </Card>
        )}

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2">
            Allowances
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LIMIT_ROWS.map((row) => {
              const value = plan.limits?.[row.key]
              const unlimited = value === null || value === undefined
              return (
                <div key={row.key} className="rounded-xl bg-gray-50 dark:bg-white/5 px-3 py-2.5">
                  <p className="text-[16px] font-bold text-gray-900 dark:text-slate-100 leading-none">
                    {unlimited ? '∞' : `${value.toLocaleString('en-US')}${row.unit || ''}`}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mt-1.5">
                    {row.label}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2">
            What's included
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2 text-[12px] text-gray-600 dark:text-slate-300">
                <Check className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" strokeWidth={2.6} />
                {f}
              </li>
            ))}
            {plan.features.length === 0 && (
              <li className="text-[12px] text-gray-400 dark:text-slate-500">No features listed on this tier yet.</li>
            )}
          </ul>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2">
            Adoption
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Organizations', value: stats.orgs },
              { label: 'Combined MRR', value: money(stats.mrr, { compact: true }) },
              { label: 'Share of revenue', value: `${sharePct}%` },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-gray-100 dark:border-white/10 px-3 py-2.5">
                <p className="text-[16px] font-bold text-gray-900 dark:text-slate-100 leading-none">{s.value}</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mt-1.5">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2">
            Organizations on this plan
          </h3>
          {orgsOnPlan.length === 0 ? (
            <p className="text-[12px] text-gray-400 dark:text-slate-500">
              No organizations are on this tier, so it can still be deleted.
            </p>
          ) : (
            <div className="rounded-xl border border-gray-100 dark:border-white/10 overflow-hidden">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="bg-gray-50 dark:bg-white/5">
                    {['Organization', 'Status', 'Seats', 'Subscription ends', 'MRR'].map((h) => (
                      <th
                        key={h}
                        className="text-left px-3 py-2 text-[10px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orgsOnPlan.map((o) => {
                    const renewal = renewalInfo(o)
                    return (
                      <tr
                        key={o.id}
                        onClick={() => onOpenOrg(o.id)}
                        className="border-t border-gray-100 dark:border-white/5 hover:bg-gray-50/70 dark:hover:bg-white/5 transition cursor-pointer"
                      >
                        <td className="px-3 py-2">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${o.tint}`}>
                              {o.initials}
                            </span>
                            <span className="font-semibold text-gray-800 dark:text-slate-200 truncate">{o.name}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span className={`font-semibold ${ORG_STATUS_TONE[o.status]}`}>{o.status}</span>
                        </td>
                        <td className="px-3 py-2 text-gray-600 dark:text-slate-300">{o.users}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className={renewal?.expiring || renewal?.expired ? renewal.text : 'text-gray-600 dark:text-slate-300'}>
                            {renewal?.dateLabel || '—'}
                          </span>
                          <RenewalBadge renewal={renewal} className="ml-1.5" />
                        </td>
                        <td className="px-3 py-2 font-semibold text-gray-800 dark:text-slate-200">{money(o.mrr)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
