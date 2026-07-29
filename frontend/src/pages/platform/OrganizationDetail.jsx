// pages/platform/OrganizationDetail.jsx
// Everything the Platform Super Admin needs about one tenant: how much of its
// plan it has consumed (forms created vs. left, workflows, seats, storage), the
// revenue it brings in, and the administrators who run it — including handing
// the primary seat over or inviting another admin.

import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import { Card, CardHeader, Button, ConfirmModal, toast } from '../../components/ui'
import OrgFormModal from '../../components/platform/OrgFormModal'
import AdminModal from '../../components/platform/AdminModal'
import RowMenu from '../../components/platform/RowMenu'
import RenewalBadge from '../../components/platform/RenewalBadge'
import {
  FileText, Workflow, Users, HardDrive, Pencil, UserPlus, UserCog, Ban,
  CheckCircle2, Activity, HeartPulse, DollarSign, Mail, Trash2, Crown, Check,
  CalendarClock,
} from 'lucide-react'
import { ORG_STATUS_TONE, planTone, money, renewalInfo } from '../../lib/platformData'
import { platformStore, usePlatformOrg, usePlatformPlans, limitsFor } from '../../lib/platformStore'

// Quota meters go amber then red as a tenant approaches its plan ceiling.
const toneFor = (pct) =>
  pct >= 90
    ? { bar: 'bg-rose-500', text: 'text-rose-600' }
    : pct >= 70
      ? { bar: 'bg-amber-500', text: 'text-amber-600' }
      : { bar: 'bg-emerald-500', text: 'text-emerald-600' }

function QuotaCard({ icon: Icon, iconClass, label, used, limit, unit = '', leftLabel = 'left' }) {
  const unlimited = limit === null || limit === undefined
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100))
  const left = unlimited ? null : Math.max(0, Math.round((limit - used) * 10) / 10)
  const tone = toneFor(pct)

  return (
    <Card hover className="p-4">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconClass}`}>
          <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
        </div>
        {!unlimited && <span className={`text-[11px] font-bold ${tone.text}`}>{pct}%</span>}
      </div>

      <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">{label}</p>
      <p className="text-[22px] font-bold text-gray-900 dark:text-slate-100 mt-1 tracking-tight leading-none">
        {used.toLocaleString('en-US')}{unit}
        <span className="text-[12px] font-medium text-gray-400 dark:text-slate-500">
          {unlimited ? ' used' : ` / ${limit.toLocaleString('en-US')}${unit}`}
        </span>
      </p>

      <div className="mt-3 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${unlimited ? 'bg-brand-400/40' : tone.bar}`}
          style={{ width: unlimited ? '100%' : `${Math.max(pct, 2)}%` }}
        />
      </div>
      <p className="text-[10px] font-medium text-gray-400 dark:text-slate-500 mt-2">
        {unlimited ? 'Unlimited on this plan' : `${left.toLocaleString('en-US')}${unit} ${leftLabel}`}
      </p>
    </Card>
  )
}

function Stat({ icon: Icon, iconClass, label, value, hint }) {
  return (
    <div className="flex items-center gap-3 px-5 py-4">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}>
        <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">{label}</p>
        <p className="text-[15px] font-bold text-gray-900 dark:text-slate-100 leading-tight">{value}</p>
        {hint && <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">{hint}</p>}
      </div>
    </div>
  )
}

const ADMIN_STATUS_TONE = {
  Active: 'bg-emerald-50 text-emerald-700',
  Invited: 'bg-amber-50 text-amber-700',
  Suspended: 'bg-rose-50 text-rose-700',
}

export default function OrganizationDetail() {
  const { orgId } = useParams()
  const navigate = useNavigate()
  const org = usePlatformOrg(orgId)
  const plans = usePlatformPlans()

  const [dialog, setDialog] = useState(null)
  const closeDialog = () => setDialog(null)

  if (!org) {
    return (
      <AppShell title="Organization not found" back={{ to: '/platform/organizations', label: 'Organizations' }}>
        <Card className="p-10 text-center">
          <p className="text-sm text-gray-500 dark:text-slate-400">
            This organization no longer exists.{' '}
            <Link to="/platform/organizations" className="font-semibold text-brand-600 hover:underline">
              Back to all organizations
            </Link>
          </p>
        </Card>
      </AppShell>
    )
  }

  const limits = limitsFor(org, plans)
  const plan = plans.find((p) => p.name === org.plan)
  const primary = org.admins.find((a) => a.isPrimary)
  const suspended = org.status === 'Suspended'
  const renewal = renewalInfo(org)

  const handleEdit = (form) => {
    platformStore.updateOrg(org.id, form)
    closeDialog()
    toast.success('Organization updated')
  }

  const handleInvite = ({ name, email }) => {
    platformStore.inviteAdmin(org.id, { name, email })
    closeDialog()
    toast.success(`Admin invite sent to ${email}`)
  }

  const handleChangeAdmin = ({ name, email }) => {
    const next = platformStore.changePrimaryAdmin(org.id, { name, email })
    closeDialog()
    toast.success(`${next.name} is now the primary admin`)
  }

  const handleSuspendToggle = () => {
    platformStore.setOrgStatus(org.id, suspended ? 'Active' : 'Suspended')
    closeDialog()
    toast.success(suspended ? `${org.name} reactivated` : `${org.name} suspended`)
  }

  const handleRenew = () => {
    const next = platformStore.renewOrg(org.id)
    closeDialog()
    toast.success(`${next.name} renewed until ${renewalInfo(next).dateLabel}`)
  }

  const handleRemoveAdmin = () => {
    platformStore.removeAdmin(org.id, dialog.admin.id)
    closeDialog()
    toast.success(`${dialog.admin.name} no longer administers ${org.name}`)
  }

  const adminMenu = (admin) => [
    ...(admin.isPrimary
      ? []
      : [{
          label: 'Make primary admin',
          icon: Crown,
          onClick: () => {
            const next = platformStore.makePrimary(org.id, admin.id)
            toast.success(`${next.name} is now the primary admin`)
          },
        }]),
    {
      label: 'Resend invite',
      icon: Mail,
      onClick: () => {
        platformStore.resendInvite(org.id, admin.id)
        toast.success(`Invite resent to ${admin.email}`)
      },
    },
    ...(admin.isPrimary
      ? [{ label: 'Change primary admin', icon: UserCog, onClick: () => setDialog({ kind: 'change' }) }]
      : [{ separator: true }, { label: 'Remove admin', icon: Trash2, danger: true, onClick: () => setDialog({ kind: 'removeAdmin', admin }) }]),
  ]

  return (
    <AppShell
      back={{ to: '/platform/organizations', label: 'Organizations' }}
      title={org.name}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${planTone(org.plan)}`}>
            {org.plan}
          </span>
          <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] ${ORG_STATUS_TONE[org.status]}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {org.status}
          </span>
          <span className="text-[12px] text-gray-400 dark:text-slate-500">Created {org.created}</span>
          <span className="text-[12px] text-gray-400 dark:text-slate-500">Last active {org.lastActive}</span>
          {renewal && (
            <span className={`text-[12px] font-medium ${renewal.expiring || renewal.expired ? renewal.text : 'text-gray-400 dark:text-slate-500'}`}>
              {renewal.expired ? 'Ended' : 'Ends'} {renewal.dateLabel}
            </span>
          )}
          <RenewalBadge renewal={renewal} />
        </span>
      }
      actions={
        <>
          <Button variant="secondary" icon={Pencil} onClick={() => setDialog({ kind: 'edit' })}>Edit organization</Button>
          <Button
            variant={suspended ? 'success' : 'secondary'}
            icon={suspended ? CheckCircle2 : Ban}
            onClick={() => setDialog({ kind: 'suspend' })}
          >
            {suspended ? 'Reactivate' : 'Suspend'}
          </Button>
          <Button icon={UserPlus} onClick={() => setDialog({ kind: 'invite' })}>Invite admin</Button>
        </>
      }
    >
      {renewal && (renewal.expiring || renewal.expired) && (
        <Card className={`p-4 mb-4 flex flex-wrap items-center justify-between gap-3 ${renewal.urgent ? 'border-rose-200 bg-rose-50/60 dark:bg-rose-500/5' : 'border-amber-200 bg-amber-50/60 dark:bg-amber-500/5'}`}>
          <p className="text-[13px] text-gray-700 dark:text-slate-200">
            <span className="font-semibold">
              {renewal.expired
                ? 'Subscription expired'
                : renewal.daysLeft === 0
                  ? 'Subscription ends today'
                  : `Only ${renewal.label} on this subscription`}
            </span>{' '}
            — the {org.plan} term {renewal.expired ? 'ended' : 'ends'} {renewal.dateLabel}.
          </p>
          <Button
            size="sm"
            variant={renewal.urgent ? 'primary' : 'secondary'}
            icon={CalendarClock}
            onClick={() => setDialog({ kind: 'renew' })}
          >
            Renew 12 months
          </Button>
        </Card>
      )}

      {org.planChange && (
        <Card className={`p-4 mb-4 flex flex-wrap items-center justify-between gap-3 ${org.planChange === 'upgrade' ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/50'}`}>
          <p className="text-[13px] text-gray-700 dark:text-slate-200">
            <span className="font-semibold">
              {org.planChange === 'upgrade' ? 'Upgrade requested' : 'Downgrade requested'}
            </span>{' '}
            — this organization asked to move off {org.plan}.
          </p>
          <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: 'edit' })}>Review plan</Button>
        </Card>
      )}

      <h2 className="text-[13px] font-bold text-gray-700 dark:text-slate-300 mb-2.5">Plan usage</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        <QuotaCard
          icon={FileText} iconClass="bg-indigo-50 text-indigo-600"
          label="Forms created" used={org.usage.forms} limit={limits.forms} leftLabel="left to create"
        />
        <QuotaCard
          icon={Workflow} iconClass="bg-violet-50 text-violet-600"
          label="Workflows built" used={org.usage.workflows} limit={limits.workflows} leftLabel="left"
        />
        <QuotaCard
          icon={Users} iconClass="bg-emerald-50 text-emerald-600"
          label="Licensed users" used={org.users} limit={limits.users} leftLabel="seats free"
        />
        <QuotaCard
          icon={HardDrive} iconClass="bg-amber-50 text-amber-600"
          label="Storage" used={org.usage.storageGb} limit={limits.storageGb} unit=" GB" leftLabel="free"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card className="p-0 lg:col-span-2 overflow-hidden">
          <CardHeader
            title="Administrators"
            subtitle={`${org.admins.length} ${org.admins.length === 1 ? 'person' : 'people'} can administer this organization`}
            actions={
              <>
                <Button size="sm" variant="secondary" icon={UserCog} onClick={() => setDialog({ kind: 'change' })}>
                  Change admin
                </Button>
                <Button size="sm" icon={UserPlus} onClick={() => setDialog({ kind: 'invite' })}>
                  Invite admin
                </Button>
              </>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-gray-50 dark:bg-white/5 border-y border-gray-200/70 dark:border-white/10">
                  {['Admin', 'Role', 'Status', 'Last Active', ''].map((h, i) => (
                    <th
                      key={h || i}
                      className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {org.admins.map((a) => (
                  <tr key={a.id} className="border-b border-gray-100 dark:border-white/5 last:border-0 hover:bg-gray-50/70 dark:hover:bg-white/5 transition">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                          {a.initials}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-gray-800 dark:text-slate-200 truncate">{a.name}</span>
                          <span className="block text-[11px] text-gray-400 dark:text-slate-500 truncate">{a.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {a.isPrimary ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-100">
                          <Crown className="w-3 h-3" />
                          Primary admin
                        </span>
                      ) : (
                        <span className="text-[12px] text-gray-500 dark:text-slate-400">Admin</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md ${ADMIN_STATUS_TONE[a.status] || ADMIN_STATUS_TONE.Active}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-slate-400 whitespace-nowrap">{a.lastActive}</td>
                    <td className="px-4 py-3 text-right">
                      <RowMenu label={`Actions for ${a.name}`} items={adminMenu(a)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-3">
          <Card className="p-0 divide-y divide-gray-100 dark:divide-white/5">
            <Stat
              icon={Activity} iconClass="bg-blue-50 text-blue-600"
              label="Requests processed" value={org.usage.requests.toLocaleString('en-US')} hint="Since sign-up"
            />
            <Stat
              icon={HeartPulse} iconClass="bg-rose-50 text-rose-600"
              label="Health score" value={`${org.healthScore}/100`}
              hint={org.healthScore >= 85 ? 'Healthy' : org.healthScore >= 70 ? 'Watch closely' : 'At risk'}
            />
            <Stat
              icon={DollarSign} iconClass="bg-emerald-50 text-emerald-600"
              label="Monthly recurring revenue" value={money(org.mrr)}
              hint={plan ? `${plan.name} list price ${money(plan.price)}/mo` : 'Custom agreement'}
            />
          </Card>

          <Card className="p-5">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">Plan entitlements</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                  {plan ? plan.seats : 'This tenant’s plan no longer exists.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/platform/plans')}
                className="text-[11px] font-semibold text-brand-600 hover:underline shrink-0"
              >
                Edit plan
              </button>
            </div>
            <ul className="space-y-1.5">
              {(plan?.features || []).map((f) => (
                <li key={f} className="flex items-start gap-2 text-[12px] text-gray-600 dark:text-slate-300">
                  <Check className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" strokeWidth={2.6} />
                  {f}
                </li>
              ))}
            </ul>
            <Button
              size="sm"
              variant="secondary"
              className="w-full mt-4"
              onClick={() => setDialog({ kind: 'edit' })}
            >
              Change this org’s plan
            </Button>
          </Card>
        </div>
      </div>

      {dialog?.kind === 'edit' && (
        <OrgFormModal org={org} plans={plans} onClose={closeDialog} onSubmit={handleEdit} />
      )}
      {dialog?.kind === 'invite' && (
        <AdminModal mode="invite" org={org} onClose={closeDialog} onSubmit={handleInvite} />
      )}
      {dialog?.kind === 'change' && (
        <AdminModal mode="change" org={org} onClose={closeDialog} onSubmit={handleChangeAdmin} />
      )}
      <ConfirmModal
        open={dialog?.kind === 'renew'}
        onClose={closeDialog}
        onConfirm={handleRenew}
        title={`Renew ${org.name}?`}
        confirmLabel="Renew 12 months"
        message={`The ${org.plan} term ${renewal?.expired ? 'ended' : 'ends'} ${renewal?.dateLabel || '—'}. Renewing adds 12 months${renewal?.expired ? ' from today' : ' to the current term'}${org.status === 'Trial' ? ' and converts the trial to an active subscription' : ''}.`}
      />
      <ConfirmModal
        open={dialog?.kind === 'suspend'}
        onClose={closeDialog}
        onConfirm={handleSuspendToggle}
        danger={!suspended}
        title={suspended ? `Reactivate ${org.name}?` : `Suspend ${org.name}?`}
        confirmLabel={suspended ? 'Reactivate' : 'Suspend'}
        message={
          suspended
            ? 'Members regain access immediately and workflows resume running.'
            : 'Everyone in the organization loses access and its workflows stop running until you reactivate it.'
        }
      />
      <ConfirmModal
        open={dialog?.kind === 'removeAdmin'}
        onClose={closeDialog}
        onConfirm={handleRemoveAdmin}
        danger
        title={`Remove ${dialog?.admin?.name} as admin?`}
        confirmLabel="Remove admin"
        message={`They keep their ${org.name} account but lose administrator access. ${primary?.name || 'The primary admin'} remains in charge.`}
      />
    </AppShell>
  )
}
