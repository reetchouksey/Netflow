// pages/platform/Plans.jsx
// Subscription tiers offered to tenants, with how many organizations sit on
// each plan and the revenue each contributes. The Platform Super Admin can add
// a tier here and edit the price, entitlements and copy of an existing one.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import { Card, Button, ConfirmModal, Select, toast } from '../../components/ui'
import PlanFormModal from '../../components/platform/PlanFormModal'
import PlanDetailModal from '../../components/platform/PlanDetailModal'
import RowMenu from '../../components/platform/RowMenu'
import { Check, Plus, Star, Pencil, Trash2, Users, ShieldCheck, Eye } from 'lucide-react'
import { planTone, money } from '../../lib/platformData'
import { platformStore, usePlatformOrgs, usePlatformPlans, useWorkspaceSubscription } from '../../lib/platformStore'

export default function Plans() {
  const navigate = useNavigate()
  const plans = usePlatformPlans()
  const orgs = usePlatformOrgs()
  const { planName: workspacePlan } = useWorkspaceSubscription()
  const [dialog, setDialog] = useState(null)
  const closeDialog = () => setDialog(null)

  // Adoption and revenue always come from the live tenant list so an edited
  // plan can never show a stale org count.
  const usage = useMemo(() => {
    const map = {}
    for (const plan of plans) map[plan.name] = { orgs: 0, mrr: 0 }
    for (const org of orgs) {
      if (!map[org.plan]) map[org.plan] = { orgs: 0, mrr: 0 }
      map[org.plan].orgs += 1
      map[org.plan].mrr += org.mrr
    }
    return map
  }, [plans, orgs])

  // Denominator for each tier's share of revenue on the detail view.
  const platformMrr = orgs.reduce((acc, o) => acc + o.mrr, 0)

  const handleCreate = (form) => {
    const plan = platformStore.createPlan(form)
    closeDialog()
    toast.success(`${plan.name} plan created`)
  }

  const handleEdit = (form) => {
    const plan = platformStore.updatePlan(dialog.plan.name, form)
    closeDialog()
    toast.success(`${plan.name} plan updated`)
  }

  const handleDelete = () => {
    try {
      platformStore.removePlan(dialog.plan.name)
      toast.success(`${dialog.plan.name} plan deleted`)
      closeDialog()
    } catch (err) {
      closeDialog()
      toast.error(err.message)
    }
  }

  return (
    <AppShell
      title="Plans"
      subtitle="Subscription tiers available to organizations on NetFlow"
      actions={<Button icon={Plus} onClick={() => setDialog({ kind: 'create' })}>Create plan</Button>}
    >
      {/* Which tier this workspace runs on. Its allowances are what the Forms,
          Workflows and User Management screens hold everyone to. */}
      <Card className="p-4 mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-[18px] h-[18px]" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-100">
              This workspace is subscribed to {workspacePlan}
            </p>
            <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
              Forms, workflows and user seats are capped at this tier's allowance — nobody in the app can create beyond it.
            </p>
          </div>
        </div>
        <Select
          value={workspacePlan}
          aria-label="Plan this workspace is subscribed to"
          onChange={(e) => {
            platformStore.setWorkspacePlan(e.target.value)
            toast.success(`Workspace moved to the ${e.target.value} plan`)
          }}
          className="py-2 text-[13px] w-auto shrink-0"
        >
          {plans.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
        </Select>
      </Card>

      {/* One full-width row per tier, so the tiers read side by side across the
          page rather than as four tall columns. The features and the tenants on
          each tier live behind "View details". */}
      <div className="space-y-2.5">
        {plans.map((p) => {
          const stats = usage[p.name] || { orgs: 0, mrr: 0 }
          const isWorkspacePlan = p.name === workspacePlan
          const view = () => setDialog({ kind: 'view', plan: p })

          return (
            <Card
              key={p.name}
              hover
              className={`p-4 flex flex-col lg:flex-row lg:items-center gap-4 ${
                isWorkspacePlan ? 'ring-2 ring-brand-500' : p.popular ? 'ring-2 ring-brand-400/40' : ''
              }`}
            >
              <div className="lg:w-[220px] shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${planTone(p.name)}`}>
                    {p.name}
                  </span>
                  {p.popular && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-600">
                      <Star className="w-3 h-3 fill-current" />
                      Most adopted
                    </span>
                  )}
                  {isWorkspacePlan && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-600">
                      <ShieldCheck className="w-3 h-3" />
                      This workspace
                    </span>
                  )}
                </div>
                <p className="text-[22px] font-bold text-gray-900 dark:text-slate-100 tracking-tight leading-none mt-2">
                  {p.price === 0 ? 'Free' : money(p.price)}
                  {p.price > 0 && <span className="text-xs font-medium text-gray-400 dark:text-slate-500">/mo</span>}
                </p>
                <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 mt-1">{p.seats}</p>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-gray-500 dark:text-slate-400 leading-snug">{p.blurb}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                  {p.features.slice(0, 3).map((f) => (
                    <span key={f} className="inline-flex items-center gap-1.5 text-[11px] text-gray-600 dark:text-slate-300">
                      <Check className="w-3 h-3 text-emerald-500 shrink-0" strokeWidth={2.6} />
                      {f}
                    </span>
                  ))}
                  {p.features.length > 3 && (
                    <button type="button" onClick={view} className="text-[11px] font-semibold text-brand-600 hover:underline">
                      +{p.features.length - 3} more
                    </button>
                  )}
                </div>
              </div>

              {/* The hard allowance the app enforces, spelled out per resource. */}
              <div className="flex items-center gap-1.5 shrink-0">
                {[
                  { label: 'Users', value: p.limits?.users },
                  { label: 'Forms', value: p.limits?.forms },
                  { label: 'Flows', value: p.limits?.workflows },
                  { label: 'GB', value: p.limits?.storageGb },
                ].map((l) => (
                  <div key={l.label} className="w-[58px] rounded-xl bg-gray-50 dark:bg-white/5 py-2 text-center">
                    <p className="text-[13px] font-bold text-gray-900 dark:text-slate-100 leading-none">
                      {l.value == null ? '∞' : l.value.toLocaleString('en-US')}
                    </p>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mt-1">
                      {l.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="shrink-0 lg:w-[92px] lg:text-right">
                <p className="text-[13px] font-bold text-gray-800 dark:text-slate-200 leading-none">
                  {money(stats.mrr, { compact: true })}
                  <span className="text-[10px] font-medium text-gray-400">/mo</span>
                </p>
                <p className="inline-flex items-center gap-1 text-[11px] text-gray-400 dark:text-slate-500 mt-1.5">
                  <Users className="w-3 h-3" />
                  {stats.orgs} {stats.orgs === 1 ? 'org' : 'orgs'}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button size="sm" variant="secondary" icon={Eye} onClick={view}>View details</Button>
                <RowMenu
                  label={`Actions for the ${p.name} plan`}
                  items={[
                    { label: 'View details', icon: Eye, onClick: view },
                    { label: 'Edit plan', icon: Pencil, onClick: () => setDialog({ kind: 'edit', plan: p }) },
                    { separator: true },
                    { label: 'Delete plan', icon: Trash2, danger: true, onClick: () => setDialog({ kind: 'delete', plan: p }) },
                  ]}
                />
              </div>
            </Card>
          )
        })}
      </div>

      {dialog?.kind === 'view' && (
        <PlanDetailModal
          plan={dialog.plan}
          stats={usage[dialog.plan.name] || { orgs: 0, mrr: 0 }}
          orgsOnPlan={orgs.filter((o) => o.plan === dialog.plan.name)}
          sharePct={platformMrr ? Math.round(((usage[dialog.plan.name]?.mrr || 0) / platformMrr) * 100) : 0}
          isWorkspacePlan={dialog.plan.name === workspacePlan}
          onClose={closeDialog}
          onEdit={() => setDialog({ kind: 'edit', plan: dialog.plan })}
          onOpenOrg={(id) => navigate(`/platform/organizations/${id}`)}
        />
      )}
      {dialog?.kind === 'create' && <PlanFormModal onClose={closeDialog} onSubmit={handleCreate} />}
      {dialog?.kind === 'edit' && <PlanFormModal plan={dialog.plan} onClose={closeDialog} onSubmit={handleEdit} />}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={closeDialog}
        onConfirm={handleDelete}
        danger
        title={`Delete the ${dialog?.plan?.name} plan?`}
        confirmLabel="Delete plan"
        message="New organizations will no longer be able to choose this tier. Plans with organizations on them can't be deleted."
      />
    </AppShell>
  )
}
