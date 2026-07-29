// Shared - Phase 2 - Dashboard.jsx
// One dashboard design for everyone. The KPI card set (keys + layout) is
// identical for every role — only the underlying data changes:
//   • Builders / Admins  → org-wide analytics
//   • Employees          → their own requests
import React, { useEffect, useId, useMemo, useState } from 'react'
import { animate } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { api } from '../utils/api'
import { useUser, ROLE_LABELS } from '../utils/auth'
import { canViewReports } from '../utils/permissions'
import { isPlatformAdmin } from '../config/rbac'
import PlatformDashboard from './platform/PlatformDashboard'
import { useWorkflows } from '../lib/workflowsStore'
import { useTasks } from '../lib/tasksStore'

// ---------- helpers -------------------------------------------------------

const fmt = (n) => (n == null ? '0' : Number(n).toLocaleString())

function timeAgo(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

// Bucket a list of items into `days` daily counts by an ISO date accessor.
function bucketByDay(items, days, isoOf, weight = () => 1) {
  const buckets = new Array(days).fill(0)
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const dayMs = 86400000
  for (const it of items) {
    const iso = isoOf(it)
    if (!iso) continue
    const t = new Date(iso).getTime()
    const idx = days - 1 - Math.floor((startOfToday - new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime()) / dayMs)
    if (idx >= 0 && idx < days) buckets[idx] += weight(it)
  }
  return buckets
}

// Percent change of the most recent half of a daily series vs the prior half.
function deltaOf(series) {
  if (!series || series.length < 2) return null
  const half = Math.floor(series.length / 2)
  const prev = series.slice(0, half).reduce((a, b) => a + b, 0)
  const curr = series.slice(half).reduce((a, b) => a + b, 0)
  if (prev === 0) return curr > 0 ? 100 : null
  return Number((((curr - prev) / prev) * 100).toFixed(1))
}

// ---------- sparkline -----------------------------------------------------

function Sparkline({ data = [], color = '#6366f1', width = 104, height = 36 }) {
  const id = useId()
  const series = data.length ? data : [0, 0]
  const max = Math.max(...series, 1)
  const min = Math.min(...series, 0)
  const range = max - min || 1
  const stepX = width / Math.max(series.length - 1, 1)
  const pts = series.map((v, i) => [i * stepX, height - 4 - ((v - min) / range) * (height - 8)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L ${width} ${height} L 0 ${height} Z`
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ---------- KPI card (shared keys) ----------------------------------------

function DeltaBadge({ delta }) {
  if (delta == null) return <span className="text-[11px] text-gray-400 dark:text-slate-500">vs last 7 days</span>
  const up = delta >= 0
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11pxc] font-semibold ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
        <path strokeLinecap="round" strokeLinejoin="round" d={up ? 'M5 15l7-7 7 7' : 'M19 9l-7 7-7-7'} />
      </svg>
      {Math.abs(delta)}%
      <span className="font-normal text-gray-400 dark:text-slate-500 ml-1">vs last 7 days</span>
    </span>
  )
}

// Count-up animation for numeric KPI values (framer-motion driven).
function AnimatedNumber({ value }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    const controls = animate(0, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(v),
    })
    return () => controls.stop()
  }, [value])
  return <>{fmt(Math.round(display))}</>
}

function KpiCard({ icon: Icon, label, value, delta, spark, sparkColor, accent }) {
  const [hovered, setHovered] = useState(false)
  // Subtle progress bar: latest point relative to the series peak.
  const progressPct = useMemo(() => {
    if (!spark || spark.length === 0) return 0
    const max = Math.max(...spark, 1)
    const last = spark[spark.length - 1] || 0
    return Math.max(6, Math.min(100, Math.round((last / max) * 100)))
  }, [spark])
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-[20px] p-5 shadow-soft transition-all duration-300 ease-out hover:-translate-y-1"
      style={hovered && accent ? { boxShadow: `0 16px 32px -12px ${accent}55`, borderColor: `${accent}55` } : undefined}
    >
      <div className="flex items-start justify-between">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105"
          style={{ backgroundColor: `${accent}1A`, color: accent }}
        >
          <Icon className="w-5 h-5" strokeWidth={2.2} />
        </div>
        <Sparkline data={spark} color={sparkColor} />
      </div>
      <p className="text-[13px] text-gray-500 dark:text-slate-400 mt-4">{label}</p>
      <p className="text-[32px] font-bold text-gray-900 dark:text-slate-100 leading-none mt-1">{typeof value === 'number' ? <AnimatedNumber value={value} /> : value}</p>
      <div className="mt-2"><DeltaBadge delta={delta} /></div>
      <div className="mt-3 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, backgroundColor: accent }} />
      </div>
    </div>
  )
}

// The five KPI keys — identical for every role. Only `value/delta/spark`
// (supplied per-role) differ. Colors match the design mockup: violet, teal,
// pink, orange, red.
// cardBg = resting tint; activeBg = a darker shade of the SAME hue used when the
// card is selected; accent = the hue's border/ring/glow color.
const KPI_DEFS = [
  { key: 'total',     label: 'Total Requests',   icon: IconInbox,     sparkColor: '#2563EB', accent: '#2563EB' },
  { key: 'completed', label: 'Completed',        icon: IconCheck,     sparkColor: '#22C55E', accent: '#22C55E' },
  { key: 'progress',  label: 'In Progress',      icon: IconRefresh,   sparkColor: '#8B5CF6', accent: '#8B5CF6' },
  { key: 'pending',   label: 'Pending Approval', icon: IconHourglass, sparkColor: '#F59E0B', accent: '#F59E0B' },
  { key: 'overdue',   label: 'Overdue',          icon: IconAlert,     sparkColor: '#EF4444', accent: '#EF4444' },
  { key: 'avgtime',   label: 'Avg Completion Time', icon: IconClock,  sparkColor: '#06B6D4', accent: '#06B6D4' },
]

function KpiRow({ values }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {KPI_DEFS.map((d) => {
        const v = values[d.key] || {}
        return (
          <KpiCard
            key={d.key}
            icon={d.icon}
            sparkColor={d.sparkColor}
            accent={d.accent}
            label={d.label}
            value={v.value ?? 0}
            delta={v.delta ?? null}
            spark={v.spark || []}
          />
        )
      })}
    </div>
  )
}

// ---------- workflow performance (bar + line combo) -----------------------

// Round-top rectangle: rounds only the top-left + top-right corners.
function roundedTopRect(x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h))
  if (h <= 0) return ''
  return `M ${x} ${y + h} L ${x} ${y + rr} Q ${x} ${y} ${x + rr} ${y} L ${x + w - rr} ${y} Q ${x + w} ${y} ${x + w} ${y + rr} L ${x + w} ${y + h} Z`
}

// Catmull-Rom → Bezier for a smooth curve through the given points.
function smoothPath(points) {
  if (!points.length) return ''
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`
  let d = `M ${points[0][0]} ${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] || p2
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0]} ${p2[1]}`
  }
  return d
}

// Dual-axis: left = Requests count (bars), right = Avg Completion Time in hours (line).
function PerfChart({ series }) {
  const [hover, setHover] = useState(null)
  const W = 680, H = 260, padL = 42, padR = 46, padT = 20, padB = 36
  if (!series || series.length === 0) {
    return <div className="flex items-center justify-center h-56 text-xs text-gray-400 dark:text-slate-500">No performance data for this period</div>
  }
  const maxCount = Math.max(...series.map((r) => Math.max(r.started, r.completed)), 8)
  const timeVals = series.map((r) => r.avgCompletionHours).filter((v) => v != null && v > 0)
  const maxTime = timeVals.length ? Math.max(...timeVals, 1) : 1
  const yCount = (v) => padT + (1 - v / maxCount) * (H - padT - padB)
  const yTime = (v) => padT + (1 - v / maxTime) * (H - padT - padB)
  const bandW = (W - padL - padR) / series.length
  // Two side-by-side bars per band ("started" behind, "completed" in front).
  const barW = Math.min(14, Math.max(4, bandW * 0.32))
  const gap = 2
  const cx = (i) => padL + bandW * i + bandW / 2

  const timePts = series.map((r, i) => (r.avgCompletionHours != null && r.avgCompletionHours > 0
    ? [cx(i), yTime(r.avgCompletionHours)] : null)).filter(Boolean)
  const linePath = smoothPath(timePts)

  // X-axis: pick ~6 labels evenly to avoid crowding on 30/90-day ranges.
  const labelStep = Math.max(1, Math.ceil(series.length / 7))

  const countTicks = [0, Math.round(maxCount / 3), Math.round((maxCount * 2) / 3), maxCount].map((v) => ({ v, y: yCount(v) }))
  const timeTicks = [0, Math.round(maxTime / 2), Math.round(maxTime)].map((v) => ({ v, y: yTime(v) }))
  const fmtT = (h) => {
    if (h == null) return '—'
    if (h < 1) return `${Math.round(h * 60)}m`
    const hh = Math.floor(h)
    const mm = Math.round((h - hh) * 60)
    return mm ? `${hh}h ${mm}m` : `${hh}h`
  }

  return (
    <div className="relative">
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="block" onMouseLeave={() => setHover(null)}>
        <defs>
          {/* Started bar — lighter violet gradient (bottom → top: light → mid) */}
          <linearGradient id="grad-started" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%"   stopColor="#ddd6fe" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
          {/* Completed bar — deep violet gradient */}
          <linearGradient id="grad-completed" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%"   stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          {/* Avg completion time area fill under the line */}
          <linearGradient id="grad-time" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#06b6d4" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + left-axis tick labels */}
        {countTicks.map((t) => (
          <g key={`c${t.v}`}>
            <line x1={padL} y1={t.y} x2={W - padR} y2={t.y} stroke="#f1f5f9" />
            <text x={padL - 8} y={t.y + 3} textAnchor="end" fontSize="9" fill="#94a3b8">{t.v}</text>
          </g>
        ))}
        {/* Right-axis tick labels (avg completion time) */}
        {timeTicks.map((t) => (
          <text key={`t${t.v}`} x={W - padR + 8} y={t.y + 3} textAnchor="start" fontSize="9" fill="#06b6d4">{fmtT(t.v)}</text>
        ))}

        {/* Axis labels */}
        <text x={padL - 6} y={padT - 6} textAnchor="end" fontSize="8.5" fill="#94a3b8">Requests</text>
        <text x={W - padR + 6} y={padT - 6} textAnchor="start" fontSize="8.5" fill="#06b6d4">Time (h)</text>

        {/* Bars */}
        {series.map((r, i) => {
          const startedH = Math.max(0, H - padB - yCount(r.started))
          const completedH = Math.max(0, H - padB - yCount(r.completed))
          const xStarted = cx(i) - barW - gap / 2
          const xCompleted = cx(i) + gap / 2
          // A day with no runs still gets a mark on the baseline, so a quiet
          // stretch reads as "nothing happened" rather than as a hole where the
          // chart failed to draw.
          const idle = r.started === 0 && r.completed === 0
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              {idle ? (
                <rect x={xStarted} y={H - padB - 2} width={barW * 2 + gap} height={2} rx={1} fill="#e2e8f0" />
              ) : (
                <>
                  <path d={roundedTopRect(xStarted, yCount(r.started), barW, startedH, 3)} fill="url(#grad-started)" />
                  <path d={roundedTopRect(xCompleted, yCount(r.completed), barW, completedH, 3)} fill="url(#grad-completed)" />
                </>
              )}
              <rect x={padL + bandW * i} y={padT} width={bandW} height={H - padT - padB} fill="transparent" />
              {i % labelStep === 0 && (
                <text x={cx(i)} y={H - 12} textAnchor="middle" fontSize="9" fill="#94a3b8">{r.label}</text>
              )}
            </g>
          )
        })}

        {/* Avg completion time — soft area + smooth line + dots */}
        {timePts.length > 1 && (
          <path d={`${linePath} L ${timePts[timePts.length - 1][0]} ${H - padB} L ${timePts[0][0]} ${H - padB} Z`} fill="url(#grad-time)" />
        )}
        {linePath && <path d={linePath} fill="none" stroke="#06b6d4" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />}
        {timePts.map((p, i) => <circle key={`d${i}`} cx={p[0]} cy={p[1]} r="2.8" fill="#ffffff" stroke="#06b6d4" strokeWidth="1.6" />)}

        {/* Hover crosshair */}
        {hover != null && (
          <line x1={cx(hover)} y1={padT} x2={cx(hover)} y2={H - padB} stroke="#cbd5e1" strokeDasharray="3 2" />
        )}
      </svg>

      {hover != null && (
        <div className="absolute pointer-events-none bg-white dark:bg-[#1e293b] border border-gray-200 dark:border-white/10 rounded-lg shadow-lg px-3 py-2 text-[11px]"
          style={{ top: 6, left: `calc(${(cx(hover) / W) * 100}% + 8px)` }}>
          <p className="font-semibold text-gray-800 dark:text-slate-100 mb-1">{series[hover].label}</p>
          <p className="flex items-center gap-1.5 text-gray-600 dark:text-slate-300"><span className="w-2 h-2 rounded-sm" style={{ background: '#4f46e5' }} />Completed <span className="font-semibold text-gray-900 dark:text-slate-100 ml-auto pl-3">{series[hover].completed}</span></p>
          <p className="flex items-center gap-1.5 text-gray-600 dark:text-slate-300"><span className="w-2 h-2 rounded-sm" style={{ background: '#a78bfa' }} />Started <span className="font-semibold text-gray-900 dark:text-slate-100 ml-auto pl-3">{series[hover].started}</span></p>
          <p className="flex items-center gap-1.5 text-gray-600 dark:text-slate-300"><span className="w-2 h-2 rounded-sm" style={{ background: '#ef4444' }} />Failed <span className="font-semibold text-gray-900 dark:text-slate-100 ml-auto pl-3">{series[hover].failed}</span></p>
          <p className="flex items-center gap-1.5 text-cyan-600"><span className="w-2 h-0.5 rounded" style={{ background: '#06b6d4' }} />Avg Time <span className="font-semibold ml-auto pl-3">{fmtT(series[hover].avgCompletionHours)}</span></p>
        </div>
      )}
    </div>
  )
}

const RANGE_OPTIONS = [
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
]

function PerfCard({ title, series, totals, days, onDaysChange, granularity, onGranularityChange, loading }) {
  const selected = RANGE_OPTIONS.find((o) => o.days === days)?.label ?? 'Last 7 days'
  const fmtHours = (h) => {
    if (h == null) return null
    if (h < 1) return `${Math.round(h * 60)}m`
    const hh = Math.floor(h), mm = Math.round((h - hh) * 60)
    return mm ? `${hh}h ${mm}m` : `${hh}h`
  }
  const legend = [
    { label: 'Completed', value: totals?.completed, color: '#4f46e5' },
    { label: 'Started',   value: totals?.started,   color: '#a78bfa' },
    { label: 'Failed',    value: totals?.failed,    color: '#ef4444' },
    { label: 'Avg. Completion Time', value: fmtHours(totals?.avgCompletionHours), color: '#06b6d4', line: true, text: true },
  ]
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl p-5 shadow-sm h-full">
      <div className="flex items-center justify-between mb-3 gap-3">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-slate-100">{title}</h2>
          <span title="Started, completed, failed workflows per day and their avg completion time"
            className="w-3.5 h-3.5 inline-flex items-center justify-center rounded-full border border-gray-300 text-gray-400 dark:text-slate-500 text-[8px] font-bold cursor-help">i</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selected}
            onChange={(e) => {
              const opt = RANGE_OPTIONS.find((o) => o.label === e.target.value)
              if (opt) onDaysChange(opt.days)
            }}
            className="text-xs border border-gray-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-gray-600 dark:text-slate-300 bg-white dark:bg-[#111a2e] dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-300"
          >
            {RANGE_OPTIONS.map((o) => <option key={o.days}>{o.label}</option>)}
          </select>
          <select
            value={granularity}
            onChange={(e) => onGranularityChange?.(e.target.value)}
            className="text-xs border border-gray-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-gray-600 dark:text-slate-300 bg-white dark:bg-[#111a2e] dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-300"
            aria-label="Chart granularity"
          >
            <option>Daily</option>
            <option>Weekly</option>
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mb-2">
        {legend.map((l) => (
          <span key={l.label} className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
            {l.line
              ? <span className="w-3.5 h-[3px] rounded-full inline-block" style={{ background: l.color }} />
              : <span className="w-2 h-2 rounded-full inline-block" style={{ background: l.color }} />}
            {l.label}
            {l.value != null && (
              <span className="font-semibold text-gray-800 dark:text-slate-100 ml-0.5">
                {l.text ? l.value : fmt(l.value)}
              </span>
            )}
          </span>
        ))}
      </div>
      {loading ? (
        <div className="flex items-center justify-center h-56 text-xs text-gray-400 dark:text-slate-500">Loading…</div>
      ) : (
        <PerfChart series={series} />
      )}
    </div>
  )
}

// ---------- active process route ------------------------------------------

const STEP_VIS = {
  done: { ring: 'bg-emerald-500 border-emerald-500 text-white', icon: 'check' },
  current: { ring: 'bg-blue-500 border-blue-500 text-white', icon: 'dot' },
  rejected: { ring: 'bg-rose-500 border-rose-500 text-white', icon: 'x' },
  pending: { ring: 'bg-white border-gray-300 text-gray-300', icon: 'dot' },
}

function StepGlyph({ kind }) {
  const cls = 'w-3 h-3'
  if (kind === 'check') return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
  if (kind === 'x') return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" /></svg>
  return <span className="w-1.5 h-1.5 rounded-full bg-current" />
}

function chainToSteps(req) {
  if (!req) return []
  const steps = [{ key: 'sub', title: 'Request Submitted', sub: timeAgo(req.createdAt), state: 'done' }]
  for (const s of req.chain || []) {
    let state = 'pending'
    let sub = 'Pending'
    if (s.status === 'approved') { state = 'done'; sub = s.decidedBy ? `Approved by ${s.decidedBy}` : 'Approved' }
    else if (s.status === 'rejected') { state = 'rejected'; sub = s.decidedBy ? `Rejected by ${s.decidedBy}` : 'Rejected' }
    else if (s.isCurrent) { state = 'current'; sub = `Awaiting ${s.assignee || s.roleLabel || 'approval'}` }
    else { sub = s.roleLabel ? `${s.roleLabel} · upcoming` : 'Upcoming' }
    steps.push({ key: s.nodeId, title: s.title || s.roleLabel || 'Approval', sub, state, current: s.isCurrent })
  }
  steps.push({
    key: 'done',
    title: 'Completed',
    sub: req.status === 'Approved' ? timeAgo(req.latestAt) : 'Pending',
    state: req.status === 'Approved' ? 'done' : 'pending',
  })
  return steps
}

function ProcessRouteCard({ requests, title = 'Active Process Route' }) {
  const navigate = useNavigate()
  const [selKey, setSelKey] = useState(null)
  const fallback = useMemo(
    () => requests.find((r) => r.status === 'In Review' || r.status === 'Pending') || requests[0] || null,
    [requests]
  )
  const active = requests.find((r) => r.key === selKey) || fallback
  const steps = useMemo(() => chainToSteps(active), [active])

  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl p-5 shadow-sm h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-slate-100">{title}</h2>
        {requests.length > 0 && (
          <Link to="/tasks" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">View all</Link>
        )}
      </div>
      {requests.length > 1 && (
        <select
          value={active?.key || ''}
          onChange={(e) => setSelKey(e.target.value)}
          className="mb-4 w-full text-xs border border-gray-200 dark:border-white/10 rounded-lg px-2.5 py-2 text-gray-700 dark:text-slate-200 bg-white dark:bg-[#111a2e] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          {requests.map((r) => <option key={r.key} value={r.key}>{r.title} · {r.refId}</option>)}
        </select>
      )}
      {!active ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-gray-400 dark:text-slate-500">No active processes</div>
      ) : (
        <ol className="flex-1">
          {steps.map((st, i) => {
            const vis = STEP_VIS[st.state] || STEP_VIS.pending
            return (
              <li key={st.key} className="relative pl-8 pb-4 last:pb-0">
                {i < steps.length - 1 && <span className="absolute left-[9px] top-6 bottom-0 w-px bg-gray-200" />}
                <span className={`absolute left-0 top-0.5 w-5 h-5 rounded-full border flex items-center justify-center ${vis.ring} ${st.current ? 'ring-2 ring-blue-100' : ''}`}>
                  <StepGlyph kind={vis.icon} />
                </span>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-gray-800 dark:text-slate-100 leading-tight">{st.title}</p>
                  {st.current && <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">In Progress</span>}
                </div>
                <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">{st.sub}</p>
              </li>
            )
          })}
        </ol>
      )}
      {active && (
        <button onClick={() => navigate(`/tasks/${active.latestTaskId}`)}
          className="mt-2 w-full py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-white/5 transition">
          View details
        </button>
      )}
    </div>
  )
}

// ---------- recent requests table -----------------------------------------

const STATUS_BADGE = {
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'In Review': 'bg-blue-50 text-blue-700 border-blue-200',
  Escalated: 'bg-orange-50 text-orange-700 border-orange-200',
}

const SLA_BADGE = {
  'On track': 'bg-emerald-50 text-emerald-600',
  'At risk': 'bg-amber-50 text-amber-600',
  Breached: 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300',
  Done: 'bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-slate-400',
}

function RecentRequestsCard({ rows }) {
  const navigate = useNavigate()
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl shadow-sm flex flex-col">
      <div className="px-5 py-4 flex items-center justify-between border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-slate-100">Recent Requests</h2>
        <Link to="/tasks" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">View all</Link>
      </div>
      {rows.length === 0 ? (
        <div className="py-12 text-center text-xs text-gray-400 dark:text-slate-500">No requests yet</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-gray-400 dark:text-slate-500 border-b border-gray-50">
                <th className="px-5 py-2.5 font-semibold">Request ID</th>
                <th className="px-3 py-2.5 font-semibold">Request Name</th>
                <th className="px-3 py-2.5 font-semibold">Requested By</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">SLA</th>
                <th className="px-5 py-2.5 font-semibold text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer transition" onClick={() => navigate(`/tasks/${r.taskId}`)}>
                  <td className="px-5 py-3 text-[11px] font-semibold text-gray-700 dark:text-slate-200 whitespace-nowrap">{r.refId}</td>
                  <td className="px-3 py-3">
                    <p className="text-xs font-medium text-gray-800 dark:text-slate-100 truncate max-w-[180px]">{r.name}</p>
                  </td>
                  <td className="px-3 py-3 text-xs text-gray-600 dark:text-slate-300 truncate max-w-[120px]">{r.requestedBy}</td>
                  <td className="px-3 py-3">
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${STATUS_BADGE[r.status] || STATUS_BADGE['In Review']}`}>{r.status}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${SLA_BADGE[r.sla] || SLA_BADGE.Done}`}>{r.sla}</span>
                  </td>
                  <td className="px-5 py-3 text-[10px] text-gray-400 dark:text-slate-500 text-right whitespace-nowrap">{timeAgo(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ---------- bottom mini-stats ---------------------------------------------

function MiniStat({ icon: Icon, tint, label, value, delta, spark, sparkColor, iconFrom, iconTo }) {
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        {iconFrom ? (
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-md"
            style={{ background: `linear-gradient(135deg, ${iconFrom}, ${iconTo})`, boxShadow: `0 6px 14px -5px ${iconTo}99` }}
          >
            <Icon className="w-4 h-4" strokeWidth={2.4} />
          </span>
        ) : (
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${tint.bg}`}>
            <Icon className={`w-4 h-4 ${tint.fg}`} />
          </span>
        )}
        <Sparkline data={spark} color={sparkColor} width={72} height={28} />
      </div>
      <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-3">{label}</p>
      <div className="flex items-end justify-between">
        <p className="text-xl font-bold text-gray-900 dark:text-slate-100">{value}</p>
        {delta != null && (
          <span className={`text-[10px] font-semibold ${delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}%
          </span>
        )}
      </div>
    </div>
  )
}

// ---------- request grouping (employee) -----------------------------------

function groupRequests(tasks, myId) {
  const mine = tasks.filter((t) => (myId ? t.submittedById === myId : true))
  const byExec = new Map()
  for (const t of mine) {
    const key = t._raw?.workflowExecutionId ? String(t._raw.workflowExecutionId) : t.id
    if (!byExec.has(key)) byExec.set(key, [])
    byExec.get(key).push(t)
  }
  const requests = []
  for (const [key, group] of byExec) {
    const sorted = [...group].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    const chain = sorted.find((t) => (t.approvalChain || []).length > 0)?.approvalChain || []
    let status, progress
    if (chain.length > 0) {
      const approved = chain.filter((s) => s.status === 'approved').length
      if (chain.some((s) => s.status === 'rejected')) { status = 'Rejected'; progress = 100 }
      else if (approved === chain.length) { status = 'Approved'; progress = 100 }
      else if (approved > 0) { status = 'In Review'; progress = Math.round((approved / chain.length) * 100) }
      else { status = 'Pending'; progress = 0 }
    } else {
      const statuses = sorted.map((t) => t.status)
      const approvedCount = statuses.filter((s) => s === 'Approved').length
      if (statuses.includes('Rejected')) status = 'Rejected'
      else if (statuses.includes('Pending') || statuses.includes('Escalated')) status = approvedCount > 0 ? 'In Review' : 'Pending'
      else if (approvedCount > 0) status = 'Approved'
      else status = 'Pending'
      progress = status === 'Approved' ? 100 : status === 'Rejected' ? 100 : status === 'In Review' ? 60 : 25
    }
    const isExec = !!first._raw?.workflowExecutionId
    requests.push({
      key,
      title: (first.title || 'Request').replace(/\s*—\s*Approval Required\s*$/i, ''),
      requester: first.requester,
      createdAt: first.createdAt,
      latestAt: last.createdAt || first.createdAt,
      status,
      progress,
      chain,
      slaBreached: sorted.some((t) => t.slaBreached),
      dueInMinutes: last.dueInMinutes,
      refId: `${isExec ? 'EX' : 'REQ'}-${String(key).slice(-6).toUpperCase()}`,
      latestTaskId: last.id,
    })
  }
  return requests.sort((a, b) => new Date(b.latestAt || 0) - new Date(a.latestAt || 0))
}

// ---------- employee-specific side cards ----------------------------------

function DonutChart({ segments, total }) {
  const R = 34, C = 2 * Math.PI * R
  let offset = 0
  if (total === 0) {
    return (
      <svg width={92} height={92} viewBox="0 0 100 100" className="shrink-0">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#f1f5f9" strokeWidth="13" />
        <text x="50" y="54" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1f2937">0</text>
      </svg>
    )
  }
  return (
    <svg width={92} height={92} viewBox="0 0 100 100" className="shrink-0">
      <circle cx="50" cy="50" r={R} fill="none" stroke="#f1f5f9" strokeWidth="13" />
      {segments.map((s, i) => {
        if (!s.value) return null
        const len = (s.value / total) * C
        const el = <circle key={i} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="13"
          strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 50 50)" />
        offset += len
        return el
      })}
      <text x="50" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1f2937">{total}</text>
      <text x="50" y="61" textAnchor="middle" fontSize="7" fill="#9ca3af">Total</text>
    </svg>
  )
}

function RequestSummaryCard({ requests }) {
  const navigate = useNavigate()
  const segs = useMemo(() => ([
    { label: 'Approved', value: requests.filter((r) => r.status === 'Approved').length, color: '#22c55e' },
    { label: 'In Review', value: requests.filter((r) => r.status === 'In Review').length, color: '#3b82f6' },
    { label: 'Pending', value: requests.filter((r) => r.status === 'Pending').length, color: '#f59e0b' },
    { label: 'Rejected', value: requests.filter((r) => r.status === 'Rejected').length, color: '#ef4444' },
  ]), [requests])
  const total = segs.reduce((s, x) => s + x.value, 0)
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-800 dark:text-slate-100 mb-4">Request Summary</h2>
      <div className="flex items-center gap-4">
        <DonutChart segments={segs} total={total} />
        <ul className="space-y-1.5 text-xs text-gray-600 dark:text-slate-300 flex-1">
          {segs.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="flex-1">{s.label}</span>
              <span className="text-gray-400 dark:text-slate-500 font-medium">{s.value}{total ? ` (${Math.round((s.value / total) * 100)}%)` : ''}</span>
            </li>
          ))}
        </ul>
      </div>
      <button onClick={() => navigate('/tasks')}
        className="mt-4 w-full py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-white/5 transition">
        View all requests
      </button>
    </div>
  )
}

function NeedsAttentionCard({ rejected, approvals }) {
  const navigate = useNavigate()
  const items = [
    ...rejected.map((r) => ({ key: `r-${r.key}`, title: r.title, note: 'Rejected — needs revisit', taskId: r.latestTaskId, tone: 'rose' })),
    ...approvals.map((t) => ({ key: `a-${t.id}`, title: (t.title || 'Task').replace(/\s*—\s*Approval Required\s*$/i, ''), note: 'Awaiting your approval', taskId: t.id, tone: 'amber' })),
  ]
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-800 dark:text-slate-100 mb-4">Needs Your Attention</h2>
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <IconCheck className="w-6 h-6 text-emerald-500 mb-2" />
          <p className="text-xs text-gray-400 dark:text-slate-500">You're all caught up</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.slice(0, 5).map((it) => (
            <li key={it.key}>
              <button onClick={() => navigate(`/tasks/${it.taskId}`)}
                className="w-full text-left flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${it.tone === 'rose' ? 'bg-rose-500' : 'bg-amber-400'}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-gray-800 dark:text-slate-100 truncate">{it.title}</p>
                  <p className={`text-[10px] mt-0.5 ${it.tone === 'rose' ? 'text-rose-600' : 'text-amber-600'}`}>{it.note}</p>
                </div>
                <span className="text-gray-300 text-xs">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- page header ---------------------------------------------------

// Which designations see the whole organization vs their own department.
const ORG_WIDE_ROLES = new Set(['Admin', 'CEO'])

function DashHeader({ name, role, user }) {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const roleName = user?.role?.name || null
  const designation = roleName ? (ROLE_LABELS[roleName] || roleName) : 'Member'

  let scopeText
  if (role === 'builder') {
    scopeText = ORG_WIDE_ROLES.has(roleName)
      ? "Organization overview — here's what's happening across all departments."
      : `${user?.department || 'Your'} department overview — here's what's happening in your department.`
  } else {
    scopeText = "Here's the latest on your requests today."
  }

  const now = new Date()
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <div className="mb-8 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#111a2e] shadow-soft p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100 tracking-tight">Welcome back, {name}</h1>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-500/30">
              {designation}
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">{greeting} · {dateLabel} — {scopeText}</p>
        </div>

        {/* Employees use the single "New Request" button in the top bar (opens
            the request picker); only builders get an in-page action here. */}
        {role === 'builder' && (
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/workflows/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] hover:-translate-y-0.5 text-white text-sm font-semibold shadow-sm shadow-blue-600/25 transition-all duration-200">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
              Create Workflow
            </Link>
            <Link to="/analytics"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-700 dark:text-slate-200 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-white/10 hover:-translate-y-0.5 transition-all duration-200">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" /></svg>
              Export
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- compact stat tile + bottom cards ------------------------------

function StatTile({ icon: Icon, label, value, accent }) {
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-[18px] p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${accent}1A`, color: accent }}>
          <Icon className="w-4 h-4" strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate">{label}</p>
          <p className="text-lg font-bold text-gray-900 dark:text-slate-100 leading-tight">{value}</p>
        </div>
      </div>
    </div>
  )
}

function DashCard({ title, action, children }) {
  return (
    <div className="bg-white dark:bg-[#111a2e] border border-gray-100 dark:border-white/10 rounded-2xl p-5 shadow-soft">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-slate-100">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  )
}

const cardInitials = (name) => (name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'

// Pure helper (kept outside render) so segment offsets are computed without
// mutating a render-scope variable.
function donutArcs(segments, total) {
  let offset = 0
  return segments.map((seg) => {
    const pct = (seg.value / total) * 100
    const arc = { key: seg.label, color: seg.color, pct, offset }
    offset += pct
    return arc
  })
}

function DonutMini({ segments, total }) {
  const t = total || segments.reduce((s, x) => s + x.value, 0) || 1
  const arcs = donutArcs(segments, t)
  return (
    <div className="relative w-28 h-28 shrink-0">
      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
        <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="3.6" />
        {arcs.map((a) => (
          <circle key={a.key} cx="18" cy="18" r="15.9155" fill="none" stroke={a.color}
            strokeWidth="3.6" strokeDasharray={`${a.pct} ${100 - a.pct}`} strokeDashoffset={-a.offset} />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold text-gray-900 dark:text-slate-100 leading-none">{fmt(t)}</span>
        <span className="text-[10px] text-gray-400 dark:text-slate-500">Total</span>
      </div>
    </div>
  )
}

function TopWorkflowsCard({ items }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981']
  return (
    <DashCard title="Top Workflows" action={<Link to="/workflows" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">View all</Link>}>
      {items.length === 0 ? (
        <p className="text-xs text-gray-400 dark:text-slate-500 py-8 text-center">No workflow activity yet.</p>
      ) : (
        <ul className="space-y-3.5">
          {items.map((it, i) => (
            <li key={it.label} className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: colors[i % colors.length] }} />
              <span className="text-[13px] text-gray-700 dark:text-slate-200 truncate flex-1 min-w-0">{it.label}</span>
              <span className="w-16 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden hidden sm:block">
                <span className="block h-full rounded-full" style={{ width: `${(it.count / max) * 100}%`, backgroundColor: colors[i % colors.length] }} />
              </span>
              <span className="text-[13px] font-semibold text-gray-900 dark:text-slate-100 tabular-nums w-8 text-right">{it.count}</span>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  )
}

function StatusDonutCard({ segments }) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  return (
    <DashCard title="Requests by Status">
      <div className="flex items-center gap-4">
        <DonutMini segments={segments} total={total} />
        <ul className="flex-1 space-y-2 text-sm min-w-0">
          {segments.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              <span className="text-gray-600 dark:text-slate-300 flex-1 truncate">{s.label}</span>
              <span className="font-semibold text-gray-900 dark:text-slate-100 tabular-nums">{fmt(s.value)}</span>
              <span className="text-[11px] text-gray-400 dark:text-slate-500 w-9 text-right">{total ? Math.round((s.value / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      </div>
    </DashCard>
  )
}

function RecentActivityCard({ rows }) {
  return (
    <DashCard title="Recent Activity" action={<Link to="/tasks" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">View all</Link>}>
      {rows.length === 0 ? (
        <p className="text-xs text-gray-400 dark:text-slate-500 py-8 text-center">No recent activity.</p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r) => (
            <li key={r.id} className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-[11px] font-semibold shrink-0">{cardInitials(r.requestedBy)}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-gray-800 dark:text-slate-100 truncate"><span className="font-semibold">{r.requestedBy}</span> · {r.name}</p>
                <p className="text-[11px] text-gray-400 dark:text-slate-500">{r.status} · {timeAgo(r.updatedAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashCard>
  )
}

const DEADLINE_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

function UpcomingDeadlinesCard({ items }) {
  return (
    <DashCard title="Upcoming Deadlines" action={<Link to="/tasks" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">View all</Link>}>
      {items.length === 0 ? (
        <p className="text-xs text-gray-400 dark:text-slate-500 py-8 text-center">No upcoming deadlines.</p>
      ) : (
        <ul className="space-y-3.5">
          {items.map((it) => {
            const d = it.due ? new Date(it.due) : null
            return (
              <li key={it.id} className="flex items-center gap-3">
                <span className="w-10 shrink-0 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-center py-1 leading-tight">
                  <span className="block text-[9px] font-bold">{d ? DEADLINE_MONTHS[d.getMonth()] : '--'}</span>
                  <span className="block text-sm font-bold">{d ? d.getDate() : '--'}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-gray-800 dark:text-slate-100 truncate">{it.title}</p>
                  <p className="text-[11px] text-gray-400 dark:text-slate-500">{it.dueLabel}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </DashCard>
  )
}

// ---------- builder / admin dashboard -------------------------------------

function BuilderDashboard() {
  const user = useUser()
  const workflows = useWorkflows()
  const tasks = useTasks()
  const [chartDays, setChartDays] = useState(30)
  const [chartGranularity, setChartGranularity] = useState('Daily')

  const [summary, setSummary] = useState(null)
  const [approvalDist, setApprovalDist] = useState([])
  const [completionSeries, setCompletionSeries] = useState([])
  const [activityRaw, setActivityRaw] = useState([])
  const [activityLoading, setActivityLoading] = useState(true)
  const [spark, setSpark] = useState([])
  const [usersActive, setUsersActive] = useState(null)

  useEffect(() => {
    api.get('/api/analytics/summary').then((d) => setSummary(d.summary || d)).catch(() => {})
    api.get('/api/analytics/approval-rate').then((d) => setApprovalDist(d.distribution || [])).catch(() => {})
    api.get('/api/analytics/completion-time?months=7').then((d) => setCompletionSeries(d.series || [])).catch(() => {})
    // 14-day activity powers the KPI sparklines + deltas.
    api.get('/api/analytics/activity?days=14').then((d) => setSpark(d.series || [])).catch(() => {})
    // Active-user count for the secondary stat row (best-effort).
    api.get('/api/users?isActive=true&limit=1').then((d) => setUsersActive(d.total ?? null)).catch(() => {})
  }, [])

  useEffect(() => {
    setActivityLoading(true)
    api.get(`/api/analytics/activity?days=${chartDays}`)
      .then((d) => setActivityRaw(d.series || []))
      .catch(() => setActivityRaw([]))
      .finally(() => setActivityLoading(false))
  }, [chartDays])

  const firstName = (user?.name || 'there').split(' ')[0]

  // Performance chart series (bars = started/completed, line = avg completion
  // time). Daily = one bar-pair per day; Weekly = 7-day buckets (counts summed,
  // avg completion time averaged over the days that have one).
  const perfSeries = useMemo(() => {
    const daily = activityRaw.map((row) => {
      const started = (row.completed ?? 0) + (row.inProgress ?? 0) + (row.onHold ?? 0) + (row.failed ?? 0)
      return {
        label: new Date(`${row.isoDate}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        completed: row.completed ?? 0,
        started,
        failed: row.failed ?? 0,
        avgCompletionHours: row.avgCompletionHours ?? null,
      }
    })
    if (chartGranularity !== 'Weekly') return daily

    const weeks = []
    for (let i = 0; i < daily.length; i += 7) {
      const chunk = daily.slice(i, i + 7)
      const timed = chunk.filter((d) => d.avgCompletionHours != null)
      weeks.push({
        label: `Wk of ${chunk[0].label}`,
        completed: chunk.reduce((a, d) => a + d.completed, 0),
        started: chunk.reduce((a, d) => a + d.started, 0),
        failed: chunk.reduce((a, d) => a + d.failed, 0),
        avgCompletionHours: timed.length
          ? timed.reduce((a, d) => a + d.avgCompletionHours, 0) / timed.length
          : null,
      })
    }
    return weeks
  }, [activityRaw, chartGranularity])

  const perfTotals = useMemo(() => {
    const totals = perfSeries.reduce((a, r) => ({
      completed: a.completed + r.completed,
      started:   a.started   + r.started,
      failed:    a.failed    + r.failed,
      timeSum:   a.timeSum   + (r.avgCompletionHours != null ? r.avgCompletionHours : 0),
      timeN:     a.timeN     + (r.avgCompletionHours != null ? 1 : 0),
    }), { completed: 0, started: 0, failed: 0, timeSum: 0, timeN: 0 })
    return {
      ...totals,
      avgCompletionHours: totals.timeN ? totals.timeSum / totals.timeN : null,
    }
  }, [perfSeries])

  // KPI sparklines from the 14-day activity series (real data).
  const kpiValues = useMemo(() => {
    const completedS = spark.map((r) => r.completed ?? 0)
    const progressS = spark.map((r) => r.inProgress ?? 0)
    const totalS = spark.map((r) => (r.completed ?? 0) + (r.inProgress ?? 0) + (r.onHold ?? 0) + (r.failed ?? 0))
    const pendingS = bucketByDay(tasks.filter((t) => t.status === 'Pending'), 14, (t) => t.createdAt)
    const overdueS = bucketByDay(tasks.filter((t) => t.slaBreached), 14, (t) => t.createdAt)
    return {
      total: { value: summary?.totalExecutions ?? 0, delta: deltaOf(totalS), spark: totalS },
      completed: { value: summary?.completedExecutions ?? 0, delta: deltaOf(completedS), spark: completedS },
      progress: { value: summary?.runningExecutions ?? 0, delta: deltaOf(progressS), spark: progressS },
      pending: { value: summary?.pendingTasks ?? 0, delta: deltaOf(pendingS), spark: pendingS },
      overdue: { value: tasks.filter((t) => t.slaBreached).length, delta: deltaOf(overdueS), spark: overdueS },
    }
  }, [spark, summary, tasks])

  // Requests derived from the task store for the process route + recent table.
  const allRequests = useMemo(() => groupRequests(tasks, null), [tasks])

  const recentRows = useMemo(() => allRequests.slice(0, 6).map((r) => ({
    id: r.key,
    taskId: r.latestTaskId,
    name: r.title,
    refId: r.refId,
    requestedBy: r.requester || 'Unknown',
    status: r.status,
    sla: r.slaBreached ? 'Breached' : (r.status === 'Approved' || r.status === 'Rejected') ? 'Done' : (r.dueInMinutes != null && r.dueInMinutes < 24 * 60) ? 'At risk' : 'On track',
    updatedAt: r.latestAt,
  })), [allRequests])

  const avgDays = useMemo(() => completionSeries.length ? completionSeries[completionSeries.length - 1]?.avgDays ?? null : null, [completionSeries])
  const approvalRate = useMemo(() => {
    if (approvalDist.length) {
      const approved = approvalDist.find((d) => d.label?.toLowerCase().includes('approv'))
      const total = approvalDist.reduce((s, d) => s + (d.count || 0), 0)
      if (approved && total > 0) return Math.round((approved.count / total) * 100)
    }
    return summary?.approvalRate ?? 0
  }, [approvalDist, summary])
  const activeWorkflows = workflows.filter((w) => w.status === 'Active').length

  const fmtDuration = (days) => {
    if (days == null) return '—'
    if (days >= 1) return `${days.toFixed(1)}d`
    const hrs = days * 24
    if (hrs >= 1) return `${Math.floor(hrs)}h ${Math.round((hrs % 1) * 60)}m`
    return `${Math.round(hrs * 60)}m`
  }

  // Top KPI row (6 cards) — add the Avg Completion Time card to the base set.
  const kpiValuesFull = useMemo(() => ({
    ...kpiValues,
    avgtime: { value: fmtDuration(avgDays), delta: null, spark: perfSeries.map((r) => r.avgCompletionHours || 0) },
  }), [kpiValues, avgDays, perfSeries])

  // Secondary stat row (6 compact tiles).
  const statRow = [
    { icon: IconTarget,  label: 'Success Rate',       value: `${approvalRate}%`,                              iconFrom: '#34d399', iconTo: '#10b981', accent: '#10b981' },
    { icon: IconClock,   label: 'On-Time Completion', value: `${summary?.slaCompliance ?? 0}%`,               iconFrom: '#38bdf8', iconTo: '#0ea5e9', accent: '#0ea5e9' },
    { icon: IconLayers,  label: 'Active Workflows',   value: fmt(activeWorkflows),                            iconFrom: '#a78bfa', iconTo: '#8b5cf6', accent: '#8b5cf6' },
    { icon: IconRefresh, label: 'Automations Run',    value: fmt(summary?.totalExecutions ?? 0),              iconFrom: '#fb923c', iconTo: '#f59e0b', accent: '#f59e0b' },
    { icon: IconSend,    label: 'Users Active',       value: usersActive == null ? '—' : fmt(usersActive),    iconFrom: '#f472b6', iconTo: '#ec4899', accent: '#ec4899' },
    { icon: IconAlert,   label: 'SLA Breaches',       value: fmt(summary?.slaBreaches ?? tasks.filter((t) => t.slaBreached).length), iconFrom: '#fb7185', iconTo: '#ef4444', accent: '#ef4444' },
  ]

  // Requests-by-status donut segments (from the same counts as the KPI row).
  const statusSegments = [
    { label: 'Completed',       value: kpiValues.completed.value, color: '#10b981' },
    { label: 'In Progress',     value: kpiValues.progress.value,  color: '#6366f1' },
    { label: 'Pending Approval', value: kpiValues.pending.value,  color: '#f59e0b' },
    { label: 'Overdue',         value: kpiValues.overdue.value,   color: '#ef4444' },
  ].filter((s) => s.value > 0)

  // Top workflows by task volume.
  const topWorkflows = useMemo(() => {
    const m = new Map()
    for (const t of tasks) {
      const name = (t.workflow || t.department || 'Standalone').trim() || 'Standalone'
      m.set(name, (m.get(name) || 0) + 1)
    }
    return [...m.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 5)
  }, [tasks])

  // Nearest open requests by SLA due time.
  const upcoming = useMemo(() => {
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now()
    return allRequests
      .filter((r) => r.dueInMinutes != null && r.dueInMinutes > 0 && r.status !== 'Approved' && r.status !== 'Rejected')
      .sort((a, b) => a.dueInMinutes - b.dueInMinutes)
      .slice(0, 4)
      .map((r) => {
        const mins = r.dueInMinutes
        const h = mins / 60
        const dueLabel = mins < 60 ? `Due in ${Math.max(1, Math.round(mins))}m` : h < 24 ? `Due in ${Math.round(h)}h` : `Due in ${Math.round(h / 24)}d`
        return { id: r.key, title: r.title, due: new Date(now + mins * 60000), dueLabel }
      })
  }, [allRequests])

  return (
    <AppShell>
      <DashHeader name={firstName} role="builder" user={user} />
      <div className="space-y-5">
        <KpiRow values={kpiValuesFull} />

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {statRow.map((s) => <StatTile key={s.label} {...s} />)}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2">
            <PerfCard title="Workflow Performance" series={perfSeries} totals={perfTotals}
              days={chartDays} onDaysChange={setChartDays}
              granularity={chartGranularity} onGranularityChange={setChartGranularity}
              loading={activityLoading} />
          </div>
          <ProcessRouteCard requests={allRequests} title="Active Process Route" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <TopWorkflowsCard items={topWorkflows} />
          <StatusDonutCard segments={statusSegments} />
          <RecentActivityCard rows={recentRows} />
          <UpcomingDeadlinesCard items={upcoming} />
        </div>
      </div>
    </AppShell>
  )
}

// ---------- employee dashboard --------------------------------------------

function EmployeeDashboard({ user }) {
  const tasks = useTasks()
  const myId = user?._id || user?.id || null
  const firstName = (user?.name || 'there').split(' ')[0]

  const requests = useMemo(() => groupRequests(tasks, myId), [tasks, myId])
  const myApprovals = useMemo(
    () => tasks.filter((t) => myId && t.assignedToId === myId && (t.status === 'Pending' || t.status === 'Escalated')),
    [tasks, myId]
  )
  const rejected = useMemo(() => requests.filter((r) => r.status === 'Rejected'), [requests])

  const kpiValues = useMemo(() => {
    const totalS = bucketByDay(requests, 14, (r) => r.createdAt)
    const completedS = bucketByDay(requests.filter((r) => r.status === 'Approved'), 14, (r) => r.latestAt)
    const progressS = bucketByDay(requests.filter((r) => r.status === 'In Review'), 14, (r) => r.latestAt)
    const pendingS = bucketByDay(requests.filter((r) => r.status === 'Pending'), 14, (r) => r.createdAt)
    const overdueS = bucketByDay(requests.filter((r) => r.slaBreached), 14, (r) => r.latestAt)
    return {
      total: { value: requests.length, delta: deltaOf(totalS), spark: totalS },
      completed: { value: requests.filter((r) => r.status === 'Approved').length, delta: deltaOf(completedS), spark: completedS },
      progress: { value: requests.filter((r) => r.status === 'In Review').length, delta: deltaOf(progressS), spark: progressS },
      pending: { value: requests.filter((r) => r.status === 'Pending').length, delta: deltaOf(pendingS), spark: pendingS },
      overdue: { value: requests.filter((r) => r.slaBreached).length, delta: deltaOf(overdueS), spark: overdueS },
    }
  }, [requests])

  const recentRows = useMemo(() => requests.slice(0, 6).map((r) => ({
    id: r.key,
    taskId: r.latestTaskId,
    name: r.title,
    refId: r.refId,
    requestedBy: 'You',
    status: r.status,
    sla: r.slaBreached ? 'Breached' : (r.status === 'Approved' || r.status === 'Rejected') ? 'Done' : (r.dueInMinutes != null && r.dueInMinutes < 24 * 60) ? 'At risk' : 'On track',
    updatedAt: r.latestAt,
  })), [requests])

  // Bottom mini-stats for the employee.
  const now = new Date()
  const isThisMonth = (iso) => {
    if (!iso) return false
    const d = new Date(iso)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }
  const approvedCount = requests.filter((r) => r.status === 'Approved').length
  const decided = requests.filter((r) => r.status === 'Approved' || r.status === 'Rejected').length
  const myApprovalRate = decided ? Math.round((approvedCount / decided) * 100) : 0
  const activeCount = requests.filter((r) => r.status === 'In Review' || r.status === 'Pending').length
  const submittedMonth = requests.filter((r) => isThisMonth(r.createdAt)).length

  const miniStats = [
    { icon: IconTarget, iconFrom: '#34d399', iconTo: '#10b981', label: 'My Approval Rate', value: `${myApprovalRate}%`, delta: null, spark: kpiValues.completed.spark, sparkColor: '#10b981' },
    { icon: IconClock, iconFrom: '#38bdf8', iconTo: '#0ea5e9', label: 'Active Requests', value: fmt(activeCount), delta: null, spark: kpiValues.progress.spark, sparkColor: '#0ea5e9' },
    { icon: IconSend, iconFrom: '#a78bfa', iconTo: '#8b5cf6', label: 'Submitted (mo.)', value: fmt(submittedMonth), delta: null, spark: kpiValues.total.spark, sparkColor: '#8b5cf6' },
    { icon: IconAlert, iconFrom: '#fb7185', iconTo: '#ef4444', label: 'Needs Attention', value: fmt(rejected.length + myApprovals.length), delta: null, spark: kpiValues.overdue.spark, sparkColor: '#ef4444' },
  ]

  return (
    <AppShell>
      <DashHeader name={firstName} role="employee" user={user} />
      <div className="space-y-5">
        <KpiRow values={kpiValues} />

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {miniStats.map((s) => <MiniStat key={s.label} {...s} />)}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <RequestSummaryCard requests={requests} />
          <NeedsAttentionCard rejected={rejected} approvals={myApprovals} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2">
            <RecentRequestsCard rows={recentRows} />
          </div>
          <ProcessRouteCard requests={requests} title="Track Status" />
        </div>
      </div>
    </AppShell>
  )
}

// ---------- inline icons --------------------------------------------------

function IconInbox(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0l-2.5 5a1 1 0 01-.9.6H9.4a1 1 0 01-.9-.6L6 13m14 0h-4l-1.5 2.5h-5L8 13H4" /></svg> }
function IconCheck(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg> }
function IconClock(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" /></svg> }
function IconRefresh(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v6h6M20 20v-6h-6M5 10a8 8 0 0114-4l2 2M19 14a8 8 0 01-14 4l-2-2" /></svg> }
function IconHourglass(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12M6 21h12M8 3c0 4 3 5 4 7 1-2 4-3 4-7M8 21c0-4 3-5 4-7 1 2 4 3 4 7" /></svg> }
function IconAlert(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg> }
function IconLayers(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg> }
function IconTarget(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg> }
function IconSend(p) { return <svg {...p} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg> }
// ---------- role-routed page ----------------------------------------------

function Dashboard() {
  const user = useUser()
  // The platform tier oversees tenants rather than a single organization, so it
  // gets its own overview instead of the org-level builder/employee views.
  if (isPlatformAdmin(user)) return <PlatformDashboard />
  return canViewReports(user) ? <BuilderDashboard /> : <EmployeeDashboard user={user} />
}

export default Dashboard
