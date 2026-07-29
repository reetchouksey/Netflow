// pages/platform/Organizations.jsx
// Tenant directory for the Platform Super Admin tier: revenue/trial/plan-change
// KPIs above a searchable, filterable table of every organization on NetFlow.
// Each row opens the org's detail page and carries the admin controls (invite,
// change primary admin) plus suspend/reactivate.

import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import { Card, Button, ConfirmModal, toast } from '../../components/ui'
import OrgFormModal from '../../components/platform/OrgFormModal'
import AdminModal from '../../components/platform/AdminModal'
import OrgDataModal from '../../components/platform/OrgDataModal'
import ManageAdminsModal from '../../components/platform/ManageAdminsModal'
import RowMenu from '../../components/platform/RowMenu'
import { RenewalCell } from '../../components/platform/RenewalBadge'
import {
  DollarSign, Hourglass, TrendingUp, TrendingDown, Plus, Search,
  Eye, Pencil, UserPlus, UserCog, Ban, CheckCircle2, CalendarClock, AlertTriangle, ExternalLink, Crown,
} from 'lucide-react'
import { ORG_STATUS_TONE, planTone, money, renewalInfo, expiringOrgs, RENEWAL_WARNING_DAYS } from '../../lib/platformData'
import { platformStore, usePlatformOrgs, usePlatformPlans, limitsFor } from '../../lib/platformStore'

const STATUSES = ['All statuses', 'Active', 'Trial', 'Suspended']

// The directory carries enough columns to scroll sideways on a laptop, so the
// actions column is pinned to the right edge. A sticky cell needs its own opaque
// background, plus a soft shadow to read as sitting above what slides under it.
const STICKY_ACTIONS = 'sticky right-0 shadow-[-10px_0_14px_-10px_rgba(15,23,42,0.12)]'
const TABS = [
  { key: 'directory', label: 'Directory' },
  { key: 'usage', label: 'Plan usage' },
]

// Consumption against the plan allowance. Amber past 80%, red once the tenant
// can't create any more of that resource.
function UsageCell({ used, limit, unit = '' }) {
  const unlimited = limit === null || limit === undefined
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100))
  const bar = pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'

  return (
    <div className="min-w-[96px]">
      <p className="text-[12px] font-semibold text-gray-800 dark:text-slate-200 whitespace-nowrap">
        {used.toLocaleString('en-US')}{unit}
        <span className="font-medium text-gray-400 dark:text-slate-500"> / {unlimited ? '∞' : `${limit.toLocaleString('en-US')}${unit}`}</span>
      </p>
      <div className="mt-1 h-1 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full ${unlimited ? 'bg-brand-400/40' : bar}`}
          style={{ width: unlimited ? '100%' : `${Math.max(pct, 2)}%` }}
        />
      </div>
    </div>
  )
}

// Worst-case headroom across the resources, which is what actually stops a
// tenant from creating its next form or workflow.
function headroom(org, limits) {
  const ratios = [
    [org.users, limits.users],
    [org.usage.forms, limits.forms],
    [org.usage.workflows, limits.workflows],
    [org.usage.storageGb, limits.storageGb],
  ]
    .filter(([, limit]) => limit !== null && limit !== undefined && limit > 0)
    .map(([used, limit]) => used / limit)

  const worst = ratios.length ? Math.max(...ratios) : 0
  if (worst >= 1) return { label: 'At limit', tone: 'bg-rose-50 text-rose-700' }
  if (worst >= 0.8) return { label: 'Near limit', tone: 'bg-amber-50 text-amber-700' }
  return { label: 'Healthy', tone: 'bg-emerald-50 text-emerald-700' }
}

function UsageTable({ rows, plans, onOpen }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="bg-gray-50 dark:bg-white/5 border-y border-gray-200/70 dark:border-white/10">
            {['Organization', 'Plan', 'User seats', 'Forms', 'Workflows', 'Storage', 'Headroom'].map((h) => (
              <th
                key={h}
                className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => {
            const limits = limitsFor(o, plans)
            const state = headroom(o, limits)
            return (
              <tr
                key={o.id}
                onClick={() => onOpen(o.id)}
                className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50/70 dark:hover:bg-white/5 transition cursor-pointer"
              >
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${o.tint}`}>
                      {o.initials}
                    </span>
                    <span className="font-semibold text-gray-800 dark:text-slate-200 truncate">{o.name}</span>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${planTone(o.plan)}`}>
                    {o.plan}
                  </span>
                </td>
                <td className="px-4 py-3"><UsageCell used={o.users} limit={limits.users} /></td>
                <td className="px-4 py-3"><UsageCell used={o.usage.forms} limit={limits.forms} /></td>
                <td className="px-4 py-3"><UsageCell used={o.usage.workflows} limit={limits.workflows} /></td>
                <td className="px-4 py-3"><UsageCell used={o.usage.storageGb} limit={limits.storageGb} unit=" GB" /></td>
                <td className="px-4 py-3">
                  <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md ${state.tone}`}>
                    {state.label}
                  </span>
                </td>
              </tr>
            )
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-12 text-center text-gray-400 dark:text-slate-500 text-[13px]">
                No organizations match these filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function KpiCard({ icon: Icon, iconClass, label, value, hint, onClick }) {
  const interactive = typeof onClick === 'function'
  return (
    <Card
      hover
      className={`p-4 ${interactive ? 'cursor-pointer' : ''}`}
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${iconClass}`}>
        <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
      </div>
      <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">{label}</p>
      <p className="text-[22px] font-bold text-gray-900 dark:text-slate-100 mt-1 tracking-tight leading-none">{value}</p>
      {hint && <p className="text-[10px] text-brand-500 mt-2 font-medium">{hint}</p>}
    </Card>
  )
}

export default function Organizations() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const orgs = usePlatformOrgs()
  const plans = usePlatformPlans()

  const [query, setQuery] = useState('')
  const [status, setStatus] = useState(STATUSES[0])
  const [plan, setPlan] = useState('All plans')
  const [tab, setTab] = useState(TABS[0].key)

  // Narrows the table to the tenants whose term is nearly up, from the banner.
  const [expiringOnly, setExpiringOnly] = useState(false)

  // Clicking the upgrade/downgrade KPIs filters the table to those orgs —
  // the "click to see which orgs" affordance in the design.
  const [changeFilter, setChangeFilter] = useState(null)

  // One slot for whichever dialog is open: { kind: 'create' | 'edit' | 'invite' |
  // 'change' | 'suspend', org? }. `?new=1` lets other screens (the dashboard's
  // "New org" button) land here with the create dialog already up.
  const [dialog, setDialog] = useState(() => (searchParams.has('new') ? { kind: 'create' } : null))

  const closeDialog = () => {
    setDialog(null)
    if (searchParams.has('new')) {
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }

  const kpis = useMemo(() => ({
    mrr: orgs.reduce((acc, o) => acc + o.mrr, 0),
    trials: orgs.filter((o) => o.status === 'Trial').length,
    upgrades: orgs.filter((o) => o.planChange === 'upgrade').length,
    downgrades: orgs.filter((o) => o.planChange === 'downgrade').length,
  }), [orgs])

  // Subscriptions inside the warning window, lapsed ones first.
  const expiring = expiringOrgs(orgs)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orgs.filter((o) => {
      if (q && !o.name.toLowerCase().includes(q) && !o.ownerEmail.toLowerCase().includes(q)) return false
      if (status !== STATUSES[0] && o.status !== status) return false
      if (plan !== 'All plans' && o.plan !== plan) return false
      if (changeFilter && o.planChange !== changeFilter) return false
      if (expiringOnly) {
        const renewal = renewalInfo(o)
        if (!renewal || !(renewal.expiring || renewal.expired)) return false
      }
      return true
    })
  }, [orgs, query, status, plan, changeFilter, expiringOnly])

  const toggleChange = (kind) => setChangeFilter((c) => (c === kind ? null : kind))

  const handleCreate = (form) => {
    const org = platformStore.createOrg(form)
    closeDialog()
    toast.success(`${org.name} created — invite sent to ${org.ownerEmail}`)
    navigate(`/platform/organizations/${org.id}`)
  }

  const handleEdit = (form) => {
    const org = platformStore.updateOrg(dialog.org.id, form)
    closeDialog()
    toast.success(`${org.name} updated`)
  }

  const handleInvite = ({ name, email }) => {
    platformStore.inviteAdmin(dialog.org.id, { name, email })
    closeDialog()
    toast.success(`Admin invite sent to ${email}`)
  }

  const handleChangeAdmin = ({ name, email }) => {
    const primary = platformStore.changePrimaryAdmin(dialog.org.id, { name, email })
    closeDialog()
    toast.success(`${primary.name} is now the primary admin of ${dialog.org.name}`)
  }

  const handleSuspendToggle = () => {
    const { org } = dialog
    const next = org.status === 'Suspended' ? 'Active' : 'Suspended'
    platformStore.setOrgStatus(org.id, next)
    closeDialog()
    toast.success(next === 'Suspended' ? `${org.name} suspended` : `${org.name} reactivated`)
  }

  const handleRenew = () => {
    const org = platformStore.renewOrg(dialog.org.id)
    closeDialog()
    toast.success(`${org.name} renewed until ${renewalInfo(org).dateLabel}`)
  }

  const menuItems = (o) => [
    { label: 'View organization data', icon: Eye, onClick: () => setDialog({ kind: 'data', org: o }) },
    { label: 'Open full page', icon: ExternalLink, onClick: () => navigate(`/platform/organizations/${o.id}`) },
    { label: 'Edit organization', icon: Pencil, onClick: () => setDialog({ kind: 'edit', org: o }) },
    { label: 'Renew subscription', icon: CalendarClock, onClick: () => setDialog({ kind: 'renew', org: o }) },
    { separator: true },
    { label: 'Manage admins', icon: UserCog, onClick: () => setDialog({ kind: 'admins', org: o }) },
    { label: 'Invite admin', icon: UserPlus, onClick: () => setDialog({ kind: 'invite', org: o }) },
    { label: 'Change primary admin', icon: Crown, onClick: () => setDialog({ kind: 'change', org: o }) },
    { separator: true },
    o.status === 'Suspended'
      ? { label: 'Reactivate', icon: CheckCircle2, onClick: () => setDialog({ kind: 'suspend', org: o }) }
      : { label: 'Suspend', icon: Ban, danger: true, onClick: () => setDialog({ kind: 'suspend', org: o }) },
  ]

  const selectClass =
    'text-[13px] font-medium border border-gray-200 dark:border-white/10 rounded-[12px] px-3 py-2.5 bg-white dark:bg-white/5 text-gray-600 dark:text-slate-300 focus:outline-none focus:ring-4 focus:ring-brand-500/15 focus:border-brand-400'

  return (
    <AppShell
      title="Organizations"
      subtitle="Manage tenants across NetFlow"
      actions={<Button icon={Plus} onClick={() => setDialog({ kind: 'create' })}>Create organization</Button>}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        <KpiCard
          icon={DollarSign} iconClass="bg-emerald-50 text-emerald-600"
          label="Total MRR" value={money(kpis.mrr, { compact: true })}
        />
        <KpiCard
          icon={Hourglass} iconClass="bg-amber-50 text-amber-600"
          label="Active Trials" value={kpis.trials}
        />
        <KpiCard
          icon={TrendingUp} iconClass="bg-indigo-50 text-indigo-600"
          label="Upgrade Requests" value={kpis.upgrades}
          hint={changeFilter === 'upgrade' ? 'Showing these orgs — click to clear' : 'Click to see which orgs'}
          onClick={() => toggleChange('upgrade')}
        />
        <KpiCard
          icon={TrendingDown} iconClass="bg-rose-50 text-rose-600"
          label="Downgrade Requests" value={kpis.downgrades}
          hint={changeFilter === 'downgrade' ? 'Showing these orgs — click to clear' : 'Click to see which orgs'}
          onClick={() => toggleChange('downgrade')}
        />
      </div>

      {expiring.length > 0 && (
        <Card className="p-4 mb-4 border-amber-200 bg-amber-50/60 dark:bg-amber-500/5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" strokeWidth={2.4} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-gray-800 dark:text-slate-200">
                  {expiring.length} subscription{expiring.length === 1 ? '' : 's'} ending within {RENEWAL_WARNING_DAYS} days
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5">
                  {expiring.map(({ org, renewal }) => (
                    <Link
                      key={org.id}
                      to={`/platform/organizations/${org.id}`}
                      className="text-[12px] font-medium text-gray-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-300 transition"
                    >
                      {org.name}
                      <span className={`ml-1.5 font-semibold ${renewal.text}`}>· {renewal.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setExpiringOnly((v) => !v)}>
              {expiringOnly ? 'Show all organizations' : 'Show only these'}
            </Button>
          </div>
        </Card>
      )}

      <div className="inline-flex items-center gap-1 p-1 mb-3 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-pressed={tab === t.key}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              tab === t.key
                ? 'bg-white dark:bg-white/10 text-brand-700 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="p-4 flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or owner email…"
              className="w-full pl-9 pr-3 py-2.5 text-[13px] border border-gray-200 dark:border-white/10 rounded-[12px] bg-white dark:bg-white/5 text-gray-700 dark:text-slate-200 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-brand-500/15 focus:border-brand-400"
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className={selectClass}>
            <option>All plans</option>
            {plans.map((p) => <option key={p.name}>{p.name}</option>)}
          </select>
        </div>

        {tab === 'usage' && (
          <UsageTable rows={rows} plans={plans} onOpen={(id) => navigate(`/platform/organizations/${id}`)} />
        )}

        {tab === 'directory' && (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-gray-50 dark:bg-white/5 border-y border-gray-200/70 dark:border-white/10">
                {['Organization', 'Owner', 'Plan', 'Users', 'Status', 'Subscription ends', 'Created', 'Last Active', 'Actions'].map((h) => (
                  <th
                    key={h}
                    className={`text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 whitespace-nowrap ${
                      // The row menu stays reachable however far the table is scrolled.
                      h === 'Actions' ? `${STICKY_ACTIONS} bg-gray-50 dark:bg-[#161f36]` : ''
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50/70 dark:hover:bg-white/5 transition">
                  <td className="px-4 py-3">
                    <Link to={`/platform/organizations/${o.id}`} className="flex items-center gap-2.5 min-w-0 group">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${o.tint}`}>
                        {o.initials}
                      </span>
                      <span className="font-semibold text-gray-800 dark:text-slate-200 truncate group-hover:text-brand-600 dark:group-hover:text-brand-300 transition">
                        {o.name}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block text-gray-700 dark:text-slate-300">{o.owner}</span>
                    <span className="block text-[11px] text-gray-400 dark:text-slate-500">{o.ownerEmail}</span>
                    {o.admins.length > 1 && (
                      <span className="block text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">
                        +{o.admins.length - 1} more admin{o.admins.length > 2 ? 's' : ''}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${planTone(o.plan)}`}>
                      {o.plan}
                    </span>
                    {o.planChange && (
                      <span className={`block mt-1 text-[10px] font-semibold ${o.planChange === 'upgrade' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {o.planChange === 'upgrade' ? '↗ Upgrade requested' : '↘ Downgrade requested'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700 dark:text-slate-300">{o.users}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] ${ORG_STATUS_TONE[o.status]}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <RenewalCell renewal={renewalInfo(o)} />
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400 whitespace-nowrap">{o.created}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400 whitespace-nowrap">{o.lastActive}</td>
                  <td className={`px-4 py-3 bg-white dark:bg-[#111a2e] ${STICKY_ACTIONS}`}>
                    <RowMenu label={`Actions for ${o.name}`} items={menuItems(o)} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-gray-400 dark:text-slate-500 text-[13px]">
                    No organizations match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </Card>

      {dialog?.kind === 'data' && (
        <OrgDataModal
          orgId={dialog.org.id}
          onClose={closeDialog}
          onOpenFullPage={() => navigate(`/platform/organizations/${dialog.org.id}`)}
          onManageAdmins={() => setDialog({ kind: 'admins', org: dialog.org })}
        />
      )}
      {dialog?.kind === 'admins' && (
        <ManageAdminsModal orgId={dialog.org.id} onClose={closeDialog} />
      )}
      {dialog?.kind === 'create' && (
        <OrgFormModal plans={plans} onClose={closeDialog} onSubmit={handleCreate} />
      )}
      {dialog?.kind === 'edit' && (
        <OrgFormModal org={dialog.org} plans={plans} onClose={closeDialog} onSubmit={handleEdit} />
      )}
      {dialog?.kind === 'invite' && (
        <AdminModal mode="invite" org={dialog.org} onClose={closeDialog} onSubmit={handleInvite} />
      )}
      {dialog?.kind === 'change' && (
        <AdminModal mode="change" org={dialog.org} onClose={closeDialog} onSubmit={handleChangeAdmin} />
      )}
      <ConfirmModal
        open={dialog?.kind === 'renew'}
        onClose={closeDialog}
        onConfirm={handleRenew}
        title={`Renew ${dialog?.org?.name}?`}
        confirmLabel="Renew 12 months"
        message={
          dialog?.org
            ? `Its subscription currently ends ${renewalInfo(dialog.org)?.dateLabel || 'on no set date'}. Renewing adds 12 months to the term${dialog.org.status === 'Trial' ? ' and converts the trial to an active subscription' : ''}.`
            : ''
        }
      />
      <ConfirmModal
        open={dialog?.kind === 'suspend'}
        onClose={closeDialog}
        onConfirm={handleSuspendToggle}
        danger={dialog?.org?.status !== 'Suspended'}
        title={dialog?.org?.status === 'Suspended' ? `Reactivate ${dialog.org.name}?` : `Suspend ${dialog?.org?.name}?`}
        confirmLabel={dialog?.org?.status === 'Suspended' ? 'Reactivate' : 'Suspend'}
        message={
          dialog?.org?.status === 'Suspended'
            ? 'Members regain access immediately and workflows resume running.'
            : 'Everyone in the organization loses access and its workflows stop running until you reactivate it.'
        }
      />
    </AppShell>
  )
}
