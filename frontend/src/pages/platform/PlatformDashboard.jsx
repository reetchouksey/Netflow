// pages/platform/PlatformDashboard.jsx
// Landing page for the Platform Super Admin tier: tenant-wide KPIs, run
// activity, service health, revenue trend, and the queues that need a human
// (at-risk orgs + pending signups). Rendered by Dashboard.jsx for that tier,
// so the platform lands on /dashboard like everyone else.

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import { Card, CardHeader, Button } from '../../components/ui'
import MonthSelect from '../../components/platform/MonthSelect'
import { useUser, ROLE_LABELS } from '../../utils/auth'
import {
  Building2, Users, Activity, DollarSign, Sparkles, AlertTriangle, Plus, Info,
} from 'lucide-react'
import {
  PLATFORM_KPIS, ACTIVITY_SERIES, summarizeActivity, formatMinutes,
  SYSTEM_HEALTH, MRR_SERIES, mrrGrowthPct, NEEDS_ATTENTION, SEVERITY_TONE,
  PENDING_APPROVALS, ORG_STATUS_TONE, money,
} from '../../lib/platformData'
import { usePlatformOrgs } from '../../lib/platformStore'

const greeting = () => {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const today = () =>
  new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

// ---------- KPI cards ------------------------------------------------------

function KpiCard({ icon: Icon, iconClass, label, value, delta, deltaTone = 'positive', sub }) {
  const tones = {
    positive: 'text-emerald-600',
    negative: 'text-rose-600',
    muted: 'text-gray-400 dark:text-slate-500',
  }
  return (
    <Card hover className="p-4">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${iconClass}`}>
        <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
      </div>
      <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">{label}</p>
      <p className="text-[22px] font-bold text-gray-900 dark:text-slate-100 mt-1 tracking-tight leading-none">
        {value}
      </p>
      <p className={`text-[11px] mt-2 font-semibold ${tones[deltaTone]}`}>
        {delta && <span className="mr-1">{delta}</span>}
        {sub && <span className="font-normal text-gray-400 dark:text-slate-500">{sub}</span>}
      </p>
    </Card>
  )
}

// ---------- chart hover plumbing ------------------------------------------

// Both charts stretch their SVG (preserveAspectRatio="none"), so an HTML overlay
// laid out in the same proportions lines up with the drawing without any
// coordinate maths. These zones capture the hover and the tooltip follows.
function HoverZones({ count, onHover }) {
  return (
    <div className="absolute inset-0 flex" onMouseLeave={() => onHover(null)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex-1 h-full" onMouseEnter={() => onHover(i)} />
      ))}
    </div>
  )
}

// Kept inside the plot area and nudged away from the edges so it never clips.
function ChartTooltip({ index, count, title, rows }) {
  const left = ((index + 0.5) / count) * 100
  const shift = left < 18 ? '0%' : left > 82 ? '-100%' : '-50%'

  return (
    <div
      className="pointer-events-none absolute top-0 z-10"
      style={{ left: `${left}%`, transform: `translateX(${shift})` }}
    >
      <div className="min-w-[132px] rounded-xl bg-gray-900/95 dark:bg-black/80 backdrop-blur px-3 py-2 shadow-pop">
        <p className="text-[10px] font-bold text-white/90 whitespace-nowrap">{title}</p>
        <div className="mt-1.5 space-y-1">
          {rows.map((r) => (
            <p key={r.label} className="flex items-center gap-2 text-[10px] text-white/70 whitespace-nowrap">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${r.dot}`} />
              {r.label}
              <strong className="ml-auto font-semibold text-white">{r.value}</strong>
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- Platform activity (bars + completion-time line) ----------------

const RANGE_DAYS = { 'Last 7 days': 7, 'Last 30 days': 30, 'Last 90 days': 90 }

const asBucket = (d) => ({
  key: d.date,
  label: d.label,
  tick: d.label,
  started: d.started,
  completed: d.completed,
  failed: d.failed,
  avgMinutes: d.avgMinutes,
})

// Groups days into weeks from the most recent backwards, so the newest week is
// always whole and any short week sits at the far left.
function bucketWeekly(days) {
  const weeks = []
  for (let end = days.length; end > 0; end -= 7) {
    const chunk = days.slice(Math.max(0, end - 7), end)
    weeks.unshift({
      key: chunk[0].date,
      label: chunk.length > 1 ? `${chunk[0].label} – ${chunk.at(-1).label}` : chunk[0].label,
      tick: chunk[0].label,
      started: chunk.reduce((a, d) => a + d.started, 0),
      completed: chunk.reduce((a, d) => a + d.completed, 0),
      failed: chunk.reduce((a, d) => a + d.failed, 0),
      avgMinutes: chunk.reduce((a, d) => a + d.avgMinutes, 0) / chunk.length,
    })
  }
  return weeks
}

function ActivityChart() {
  const [range, setRange] = useState('Last 30 days')
  const [grain, setGrain] = useState('Daily')
  const [hover, setHover] = useState(null)

  const days = useMemo(() => ACTIVITY_SERIES.slice(-(RANGE_DAYS[range] || 30)), [range])
  const buckets = useMemo(
    () => (grain === 'Weekly' ? bucketWeekly(days) : days.map(asBucket)),
    [days, grain]
  )
  const totals = useMemo(() => summarizeActivity(days), [days])

  const W = 100
  const H = 40
  const max = Math.max(...buckets.map((b) => b.started))

  // Avg. completion time trend, scaled to the visible window so the line always
  // uses the full middle band whatever the range.
  const minAvg = Math.min(...buckets.map((b) => b.avgMinutes))
  const maxAvg = Math.max(...buckets.map((b) => b.avgMinutes))
  const linePoints = buckets
    .map((b, i) => {
      const x = buckets.length === 1 ? W / 2 : (i / (buckets.length - 1)) * W
      const spread = maxAvg - minAvg || 1
      const y = H - ((b.avgMinutes - minAvg) / spread) * (H * 0.45) - H * 0.28
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')

  // Six evenly spaced labels, whatever the bucket count.
  const ticks = useMemo(() => {
    const n = Math.min(6, buckets.length)
    if (n <= 1) return buckets.map((b, i) => ({ i, b }))
    const step = (buckets.length - 1) / (n - 1)
    return Array.from({ length: n }, (_, k) => {
      const i = Math.round(k * step)
      return { i, b: buckets[i] }
    })
  }, [buckets])

  const legend = [
    { label: 'Completed', value: totals.completed.toLocaleString(), dot: 'bg-amber-400' },
    { label: 'Started', value: totals.started.toLocaleString(), dot: 'bg-violet-500' },
    { label: 'Failed', value: totals.failed.toLocaleString(), dot: 'bg-rose-500' },
    { label: 'Avg. Completion Time', value: totals.avgCompletion, dot: 'bg-teal-400' },
  ]

  const selectClass =
    'text-[11px] font-medium border border-gray-200 dark:border-white/10 rounded-lg px-2 py-1 bg-white dark:bg-white/5 text-gray-600 dark:text-slate-300'

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100 flex items-center gap-1.5">
          Platform Activity
          <Info className="w-3.5 h-3.5 text-gray-300 dark:text-slate-600" />
        </h3>
        <div className="flex items-center gap-2">
          <select value={range} onChange={(e) => setRange(e.target.value)} className={selectClass}>
            {Object.keys(RANGE_DAYS).map((r) => <option key={r}>{r}</option>)}
          </select>
          <select value={grain} onChange={(e) => setGrain(e.target.value)} className={selectClass}>
            <option>Daily</option>
            <option>Weekly</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4">
        {legend.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
            <span className={`w-1.5 h-1.5 rounded-full ${l.dot}`} />
            {l.label}
            <strong className="text-gray-800 dark:text-slate-200 font-semibold">{l.value}</strong>
          </span>
        ))}
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-44">
          <defs>
            <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#c4b5fd" />
            </linearGradient>
            <linearGradient id="barFillActive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6d28d9" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((g) => (
            <line key={g} x1="0" y1={H * g} x2={W} y2={H * g} stroke="#f1f5f9" strokeWidth="0.3" />
          ))}
          {buckets.map((b, i) => {
            const bw = W / buckets.length
            const h = (b.started / max) * (H * 0.86)
            return (
              <rect
                key={b.key}
                x={i * bw + bw * 0.22}
                y={H - h}
                width={bw * 0.56}
                height={h}
                rx="0.6"
                fill={hover === i ? 'url(#barFillActive)' : 'url(#barFill)'}
              />
            )
          })}
          {buckets.length > 1 && (
            <polyline points={linePoints} fill="none" stroke="#22d3ee" strokeWidth="0.7" strokeLinejoin="round" />
          )}
        </svg>

        <HoverZones count={buckets.length} onHover={setHover} />
        {hover !== null && buckets[hover] && (
          <ChartTooltip
            index={hover}
            count={buckets.length}
            title={buckets[hover].label}
            rows={[
              { label: 'Started', value: buckets[hover].started.toLocaleString(), dot: 'bg-violet-500' },
              { label: 'Completed', value: buckets[hover].completed.toLocaleString(), dot: 'bg-amber-400' },
              { label: 'Failed', value: buckets[hover].failed.toLocaleString(), dot: 'bg-rose-500' },
              { label: 'Avg. time', value: formatMinutes(buckets[hover].avgMinutes), dot: 'bg-teal-400' },
            ]}
          />
        )}

        <div className="flex justify-between mt-1.5 text-[10px] text-gray-400 dark:text-slate-500">
          {ticks.map(({ i, b }) => <span key={i}>{b.tick}</span>)}
        </div>
      </div>
    </Card>
  )
}

// ---------- System health -------------------------------------------------

function HealthPanel() {
  const barTone = {
    emerald: 'bg-emerald-400',
    violet: 'bg-violet-400',
    amber: 'bg-amber-400',
  }
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">System health</h3>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          {SYSTEM_HEALTH.status}
        </span>
      </div>
      <div className="space-y-4">
        {SYSTEM_HEALTH.metrics.map((m) => (
          <div key={m.label}>
            <div className="flex items-center justify-between text-[12px] mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-slate-300">
                <span className={`w-1.5 h-1.5 rounded-full ${barTone[m.tone]}`} />
                {m.label}
              </span>
              <strong className="font-semibold text-gray-800 dark:text-slate-200">{m.value}</strong>
            </div>
            <div className="h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
              <div className={`h-full rounded-full ${barTone[m.tone]}`} style={{ width: `${m.percent}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

// ---------- Revenue trend -------------------------------------------------

// The series only ever covers the current year, so the default view is all of it.
const MONTH_OPTIONS = MRR_SERIES.map((d) => ({ value: d.key, label: d.label }))

function MrrChart() {
  const [hover, setHover] = useState(null)
  const [fromKey, setFromKey] = useState(MRR_SERIES[0].key)
  const [toKey, setToKey] = useState(MRR_SERIES.at(-1).key)

  const series = useMemo(() => {
    const a = MRR_SERIES.findIndex((d) => d.key === fromKey)
    const b = MRR_SERIES.findIndex((d) => d.key === toKey)
    // Reading the bounds in order means picking a "from" after the "to" still
    // shows that span instead of an empty chart.
    const [lo, hi] = a <= b ? [a, b] : [b, a]
    return MRR_SERIES.slice(lo, hi + 1)
  }, [fromKey, toKey])

  const W = 100
  const H = 34
  const max = Math.max(...series.map((d) => d.value))
  const min = Math.min(...series.map((d) => d.value))
  // Scaled to the chosen months rather than to zero, so a short span still shows
  // its shape instead of a near-flat line.
  const spread = max - min || max || 1

  const pts = series.map((d, i) => {
    const x = series.length === 1 ? W / 2 : (i / (series.length - 1)) * W
    const y = H - ((d.value - min) / spread) * (H * 0.6) - H * 0.2
    return { x, y, ...d }
  })
  const line = pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
  const area = `0,${H} ${line} ${W},${H}`

  const active = hover !== null ? pts[hover] : null
  // Month-on-month change, which is the number you actually want when reading a
  // single point on the trend.
  const delta = active && hover > 0 ? active.value - pts[hover - 1].value : null
  const growth = mrrGrowthPct(series)

  const tickCount = Math.min(6, series.length)
  const tickStep = tickCount > 1 ? (series.length - 1) / (tickCount - 1) : 0
  const ticks = Array.from({ length: tickCount }, (_, k) => {
    const i = Math.round(k * tickStep)
    return { i, d: series[i] }
  })

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">Revenue trend (MRR)</h3>
        <span className={`text-[11px] font-semibold ${growth >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
          {growth >= 0 ? '+' : '−'}{Math.abs(growth)}%{' '}
          <span className="font-normal text-gray-400 dark:text-slate-500">over {series.length} mo</span>
        </span>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-slate-100 tracking-tight">
        {money((active || series.at(-1)).value, { compact: true })}
        <span className="text-xs font-medium text-gray-400 dark:text-slate-500">/mo</span>
        <span className="ml-2 text-[11px] font-semibold text-gray-400 dark:text-slate-500">
          in {(active || series.at(-1)).label}
        </span>
      </p>

      <div className="flex items-center gap-1.5 mt-3">
        <MonthSelect
          value={fromKey}
          options={MONTH_OPTIONS}
          onChange={setFromKey}
          label="First month to show"
        />
        <span className="text-[11px] text-gray-400 dark:text-slate-500">to</span>
        <MonthSelect
          value={toKey}
          options={MONTH_OPTIONS}
          onChange={setToKey}
          label="Last month to show"
        />
      </div>

      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-32">
          <defs>
            <linearGradient id="mrrFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {series.length > 1 && (
            <>
              <polygon points={area} fill="url(#mrrFill)" />
              <polyline points={line} fill="none" stroke="#10b981" strokeWidth="0.7" strokeLinejoin="round" />
            </>
          )}
          {active && (
            <line x1={active.x} y1="0" x2={active.x} y2={H} stroke="#10b981" strokeWidth="0.3" strokeDasharray="1 1" />
          )}
        </svg>

        {/* Positioned in percentages rather than drawn in the SVG, which would
            squash the dot into an ellipse under preserveAspectRatio="none". */}
        {(active || series.length === 1) && (
          <span
            className="pointer-events-none absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#111a2e]"
            style={{
              left: `${((active || pts[0]).x / W) * 100}%`,
              top: `${((active || pts[0]).y / H) * 100}%`,
            }}
          />
        )}

        <HoverZones count={pts.length} onHover={setHover} />
        {active && (
          <ChartTooltip
            index={hover}
            count={pts.length}
            title={active.label}
            rows={[
              { label: 'MRR', value: money(active.value), dot: 'bg-emerald-500' },
              {
                label: 'vs prev.',
                value: delta === null ? '—' : `${delta >= 0 ? '+' : '−'}${money(Math.abs(delta))}`,
                dot: delta === null || delta >= 0 ? 'bg-emerald-400' : 'bg-rose-400',
              },
              { label: 'Annualised', value: money(active.value * 12, { compact: true }), dot: 'bg-teal-400' },
            ]}
          />
        )}
      </div>

      <div className="flex justify-between text-[10px] text-gray-400 dark:text-slate-500 mt-1">
        {ticks.map(({ i, d }) => <span key={i}>{d.month}</span>)}
      </div>
    </Card>
  )
}

// ---------- Attention / orgs / approvals ----------------------------------

function AttentionPanel() {
  return (
    <Card className="p-0">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            Needs attention
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold">
              {NEEDS_ATTENTION.length}
            </span>
          </span>
        }
        actions={<Link to="/platform/organizations" className="text-[11px] font-semibold text-brand-500 hover:text-brand-600">View all</Link>}
      />
      <ul className="px-5 pb-4 space-y-3">
        {NEEDS_ATTENTION.map((n) => (
          <li key={n.id} className="flex items-start justify-between gap-3">
            <span className="min-w-0 flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold text-gray-800 dark:text-slate-200 truncate">{n.org}</span>
                <span className="block text-[11px] text-gray-400 dark:text-slate-500 truncate">{n.detail}</span>
              </span>
            </span>
            <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-md ${SEVERITY_TONE[n.severity]}`}>
              {n.severity}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function OrgPanel({ orgs }) {
  return (
    <Card className="p-0">
      <CardHeader
        title="Organisations"
        actions={<Link to="/platform/organizations" className="text-[11px] font-semibold text-brand-500 hover:text-brand-600">Manage all</Link>}
      />
      <ul className="px-5 pb-4 space-y-3">
        {orgs.slice(0, 3).map((o) => (
          <li key={o.id}>
            <Link to={`/platform/organizations/${o.id}`} className="flex items-center justify-between gap-3 group">
              <span className="min-w-0 flex items-center gap-2.5">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${o.tint}`}>
                  {o.initials}
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-gray-800 dark:text-slate-200 truncate group-hover:text-brand-600 dark:group-hover:text-brand-300 transition">
                    {o.name}
                  </span>
                  <span className="block text-[11px] text-gray-400 dark:text-slate-500">{o.plan}</span>
                </span>
              </span>
              <span className={`shrink-0 text-[11px] font-semibold inline-flex items-center gap-1.5 ${ORG_STATUS_TONE[o.status]}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {o.status}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ApprovalsPanel() {
  return (
    <Card className="p-0">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            Pending approvals
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-brand-50 text-brand-600 text-[10px] font-bold">
              {PENDING_APPROVALS.length}
            </span>
          </span>
        }
        actions={<button type="button" className="text-[11px] font-semibold text-brand-500 hover:text-brand-600">Review</button>}
      />
      <ul className="px-5 pb-4 space-y-3">
        {PENDING_APPROVALS.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-[12px] font-semibold text-gray-800 dark:text-slate-200 truncate">{p.org}</span>
            </span>
            <span className="shrink-0 flex items-center gap-2">
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${p.tone}`}>{p.kind}</span>
              <span className="text-[10px] text-gray-400 dark:text-slate-500">{p.age}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ---------- page ----------------------------------------------------------

export default function PlatformDashboard() {
  const user = useUser()
  const navigate = useNavigate()
  const firstName = useMemo(() => (user?.name || 'Platform').split(' ')[0], [user])
  const roleLabel = ROLE_LABELS[user?.role?.name] || 'Platform Super Admin'

  // Tenant counts come from the live registry so an org created on the
  // Organizations page is reflected here straight away.
  const orgs = usePlatformOrgs()
  const suspendedCount = orgs.filter((o) => o.status === 'Suspended').length
  const userCount = orgs.reduce((acc, o) => acc + o.users, 0)
  const arr = orgs.reduce((acc, o) => acc + o.mrr, 0) * 12

  const kpis = [
    {
      icon: Building2, iconClass: 'bg-indigo-50 text-indigo-600',
      label: 'Total Organizations', value: orgs.length,
      delta: '↑ 23.8%', sub: 'vs last 7 days',
    },
    {
      icon: Users, iconClass: 'bg-violet-50 text-violet-600',
      label: 'Platform Users', value: userCount.toLocaleString(),
      delta: '↑ 5.1%', sub: 'vs last 7 days',
    },
    {
      icon: Activity, iconClass: 'bg-cyan-50 text-cyan-600',
      label: 'Workflow Runs', value: PLATFORM_KPIS.workflowRuns.toLocaleString(),
      sub: `${PLATFORM_KPIS.runSuccessRate}% success`, deltaTone: 'muted',
    },
    {
      icon: DollarSign, iconClass: 'bg-emerald-50 text-emerald-600',
      label: 'ARR', value: money(arr, { compact: true }),
      delta: '↑ 9.4%', sub: 'vs last 7 days',
    },
    {
      icon: Sparkles, iconClass: 'bg-rose-50 text-rose-600',
      label: 'New Organizations', value: PLATFORM_KPIS.newThisMonth,
      sub: 'this month', deltaTone: 'muted',
    },
    {
      icon: AlertTriangle, iconClass: 'bg-amber-50 text-amber-600',
      label: 'Suspended Organizations', value: suspendedCount,
      sub: `${orgs.length ? Math.round((suspendedCount / orgs.length) * 100) : 0}% of total`,
      deltaTone: 'muted',
    },
  ]

  return (
    <AppShell>
      {/* Greeting */}
      <Card className="p-5 sm:p-6 mb-4 animate-slide-up">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100 tracking-tight flex items-center gap-2 flex-wrap">
              Welcome back, {firstName}
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-brand-50 text-brand-600 border border-brand-100">
                {roleLabel}
              </span>
            </h1>
            <p className="text-[13px] text-gray-500 dark:text-slate-400 mt-1">
              {greeting()} · {today()} — Platform overview — organizations across NetFlow.
            </p>
          </div>
          <Button icon={Plus} onClick={() => navigate('/platform/organizations?new=1')} className="shrink-0">
            New org
          </Button>
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-4">
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </div>

      {/* Activity + health */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 mb-4">
        <div className="xl:col-span-2"><ActivityChart /></div>
        <HealthPanel />
      </div>

      {/* Revenue + attention */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
        <MrrChart />
        <AttentionPanel />
      </div>

      {/* Orgs + approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <OrgPanel orgs={orgs} />
        <ApprovalsPanel />
      </div>
    </AppShell>
  )
}
