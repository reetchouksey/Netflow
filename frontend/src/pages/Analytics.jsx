// M3 - Phase 2 - Analytics.jsx - Live from /api/analytics/*

import { useEffect, useMemo, useRef, useState } from 'react'
import AppShell from '../components/AppShell'
import { api } from '../utils/api'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Button, Card, CardHeader, Select, Skeleton, SkeletonCards, EmptyState } from '../components/ui'
import { IconClock, IconCheck, IconAlert, IconDownload, IconChevronDown, IconAnalytics } from '../components/icons'

// `days` drives the from/to window for the summary / approval / department
// endpoints; `months` and `weeks` set the granularity for the two time-series
// endpoints (which take their own params).
const RANGES = [
  { label: 'Last 7 days',  days: 7,   months: 1,  weeks: 1  },
  { label: 'Last 30 days', days: 30,  months: 1,  weeks: 4  },
  { label: 'Last 90 days', days: 90,  months: 3,  weeks: 13 },
  { label: 'This year',    days: 365, months: 12, weeks: 52 }
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Gradient fills for horizontal bars — richer than flat colors.
const BAR_GRADIENTS = [
  'from-indigo-500 to-violet-500',
  'from-blue-500 to-cyan-400',
  'from-emerald-500 to-teal-400',
  'from-amber-500 to-orange-400',
  'from-fuchsia-500 to-pink-500',
  'from-sky-500 to-indigo-500',
  'from-rose-500 to-red-400',
  'from-purple-500 to-indigo-500'
]

const OUTCOME_COLOURS = {
  approved:  '#22c55e',
  rejected:  '#ef4444',
  escalated: '#f97316',
  pending:   '#94a3b8',
  completed: '#0ea5e9'
}

// Stable, sensible ordering for the outcome donut + legend.
const STATUS_ORDER = { approved: 0, completed: 1, pending: 2, escalated: 3, rejected: 4 }

function ChartSkeleton({ bars = 5 }) {
  return (
    <div className="space-y-3.5">
      {Array.from({ length: bars }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-3 w-20 shrink-0" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="h-3 w-10 shrink-0" />
        </div>
      ))}
    </div>
  )
}

function HorizontalBar({ label, value, suffix = '', pct, gradient, valueWidth = 'w-12' }) {
  return (
    <div className="group flex items-center gap-3">
      <span className="w-28 shrink-0 text-xs font-medium text-gray-600 text-right truncate">{label}</span>
      <div className="flex-1 h-2.5 rounded-full bg-gray-100 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-[width] duration-500 ease-out group-hover:brightness-105`}
          style={{ width: `${Math.max(2, pct)}%` }}
        />
      </div>
      <span className={`${valueWidth} shrink-0 text-xs font-semibold text-gray-700 text-right tabular-nums`}>
        {value}{suffix}
      </span>
    </div>
  )
}

// Premium KPI tile: colored accent bar, gradient icon chip, optional hint.
function KpiCard({ label, value, hint, icon: Icon, accent }) {
  return (
    <Card hover className="relative overflow-hidden p-5">
      <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2 tracking-tight tabular-nums">{value}</p>
          {hint && <p className="text-xs text-gray-400 mt-1.5">{hint}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-gradient-to-br ${accent.chip} text-white shadow-sm`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </Card>
  )
}

function CompletionTimeChart({ data, loading }) {
  const max = useMemo(() => Math.max(1, ...data.map((d) => d.hours)), [data])
  return (
    <Card>
      <CardHeader title="Avg completion time by month" subtitle="Hours from trigger to completion" />
      <div className="px-5 pb-5">
        {loading ? (
          <ChartSkeleton bars={4} />
        ) : data.length === 0 ? (
          <EmptyState
            icon={IconClock}
            title="No completed workflows yet"
            message="Completion times will appear once workflows finish."
            className="py-8!"
          />
        ) : (
          <div className="space-y-3.5">
            {data.map((d, i) => (
              <HorizontalBar
                key={d.month}
                label={d.month}
                value={d.hours.toFixed(1)}
                suffix="h"
                pct={(d.hours / max) * 100}
                gradient={BAR_GRADIENTS[i % BAR_GRADIENTS.length]}
              />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

function OutcomeDonut({ outcomes }) {
  const total = outcomes.reduce((s, o) => s + o.pct, 0) || 1
  // Precompute segment geometry so nothing is mutated inside the JSX map.
  const segments = []
  let offset = 0
  for (const o of outcomes) {
    const pct = (o.pct / total) * 100
    segments.push({ color: o.color, dashArray: `${pct} ${100 - pct}`, dashOffset: -offset })
    offset += pct
  }
  return (
    <div className="relative w-40 h-40 shrink-0">
      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
        <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#f3f4f6" strokeWidth="4" />
        {segments.map((seg, i) => (
          <circle
            key={i}
            cx="18" cy="18" r="15.9155"
            fill="none" stroke={seg.color} strokeWidth="4"
            strokeDasharray={seg.dashArray} strokeDashoffset={seg.dashOffset}
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-gray-900 tracking-tight leading-none">
          {outcomes[0]?.pct?.toFixed(0) || 0}%
        </span>
        <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider mt-1">
          {outcomes[0]?.label || '—'}
        </span>
      </div>
    </div>
  )
}

function OutcomeBreakdown({ outcomes, departments, loading }) {
  return (
    <Card>
      <CardHeader title="Approval outcome breakdown" subtitle="Share of each decision outcome" />
      <div className="px-5 pb-5">
        {loading ? (
          <div className="flex items-center gap-6">
            <Skeleton className="w-32 h-32 rounded-full shrink-0" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-36" />
            </div>
          </div>
        ) : outcomes.length === 0 ? (
          <EmptyState
            icon={IconAnalytics}
            title="No outcome data yet"
            message="Outcomes will appear once approvals are decided."
            className="py-8!"
          />
        ) : (
          <>
            <div className="flex items-center gap-6">
              <OutcomeDonut outcomes={outcomes} />
              <ul className="flex-1 space-y-2 text-sm">
                {outcomes.map((o) => (
                  <li key={o.label} className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-gray-50 transition">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: o.color }} />
                    <span className="text-gray-600 flex-1">{o.label}</span>
                    <span className="font-semibold text-gray-900 tabular-nums">{o.pct.toFixed(0)}%</span>
                  </li>
                ))}
              </ul>
            </div>

            {departments.length > 0 && (
              <div className="mt-6 pt-5 border-t border-gray-100 space-y-3">
                <p className="text-[11px] font-semibold tracking-wider text-gray-500 uppercase mb-2">Approval rate by department</p>
                {departments.map((d, i) => (
                  <HorizontalBar
                    key={d.name}
                    label={d.name}
                    value={d.pct.toFixed(0)}
                    suffix="%"
                    pct={d.pct}
                    gradient={BAR_GRADIENTS[i % BAR_GRADIENTS.length]}
                    valueWidth="w-10"
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  )
}

function SlaBreachTrend({ data, loading }) {
  const max = useMemo(() => Math.max(1, ...data.map((s) => s.value)), [data])
  return (
    <Card>
      <CardHeader title="SLA breach trend" subtitle="Breaches per week across the selected range" />
      <div className="px-5 pb-5">
        {loading ? (
          <div className="flex items-end gap-6 h-28">
            {['h-10', 'h-16', 'h-24', 'h-12', 'h-20', 'h-14'].map((h, i) => (
              <Skeleton key={i} className={`flex-1 ${h}`} />
            ))}
          </div>
        ) : data.length === 0 ? (
          <EmptyState
            icon={IconCheck}
            title="No SLA breach data"
            message="Great news — nothing has breached its SLA in this window."
            className="py-8!"
          />
        ) : (
          <div className="grid gap-4 items-end" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {data.map((s) => {
              const height = Math.max(6, (s.value / max) * 96)
              return (
                <div key={s.week} className="group flex flex-col items-center justify-end">
                  <span className="text-xs font-bold text-gray-700 mb-2 tabular-nums">{s.value}</span>
                  <div className="w-full flex items-end justify-center h-28 rounded-lg bg-gray-50">
                    <div
                      className="w-full max-w-[38px] rounded-t-lg bg-gradient-to-t from-red-500 to-rose-400 transition-[height] duration-500 ease-out group-hover:from-red-600 group-hover:to-rose-500"
                      style={{ height: `${height}px` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-gray-400 mt-2">{s.week}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Card>
  )
}

// Small dropdown that groups the CSV / Excel / PDF export actions.
function ExportMenu({ onCsv, onXlsx, onPdf, disabled }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const pick = (fn) => () => { fn(); setOpen(false) }
  const item = 'w-full text-left px-3.5 py-2 text-sm text-gray-700 hover:bg-gray-50 transition disabled:opacity-40'

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="secondary"
        size="md"
        icon={IconDownload}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        Export
        <IconChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </Button>
      {open && (
        <div className="absolute right-0 mt-2 w-44 bg-white border border-gray-200 rounded-xl shadow-pop z-20 py-1.5 animate-scale-in">
          <button type="button" className={item} onClick={pick(onCsv)}>CSV (.csv)</button>
          <button type="button" className={item} onClick={pick(onXlsx)}>Excel (.xlsx)</button>
          <button type="button" className={item} onClick={pick(onPdf)}>PDF (.pdf)</button>
        </div>
      )}
    </div>
  )
}

function Analytics() {
  const [range, setRange] = useState(RANGES[1])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState(null)
  const [completion, setCompletion] = useState([])
  const [outcomes, setOutcomes] = useState([])
  const [departments, setDepartments] = useState([])
  const [slaTrend, setSlaTrend] = useState([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    // Date window for the endpoints that accept from/to (createdAt-based).
    const iso = (d) => d.toISOString().slice(0, 10)
    const fromDate = new Date(Date.now() - Math.max(0, range.days - 1) * 86400000)
    const win = `from=${iso(fromDate)}&to=${iso(new Date())}`

    Promise.allSettled([
      api.get(`/api/analytics/summary?${win}`),
      api.get(`/api/analytics/completion-time?months=${range.months}`),
      api.get(`/api/analytics/approval-rate?${win}`),
      api.get(`/api/analytics/department-kpis?${win}`),
      api.get(`/api/analytics/sla-breaches?weeks=${range.weeks}`)
    ]).then((results) => {
      if (cancelled) return
      const [s, c, a, d, sla] = results

      if (s.status === 'fulfilled') setSummary(s.value.summary || s.value)

      // completion-time → { series: [{ year, month, label, avgDays, totalCompleted }] }
      if (c.status === 'fulfilled') {
        const list = c.value.series || c.value.completionTime || c.value.data || []
        setCompletion(list.map((row) => ({
          month: (row.year && row.month) ? `${MONTHS[row.month - 1]} ${row.year}` : (row.label || row._id || 'n/a'),
          hours: row.avgDays != null ? row.avgDays * 24 : (row.avgHours ?? row.hours ?? 0)
        })))
      }

      // approval-rate → { distribution: [{ status, label, count, color }] }; turn counts into %.
      if (a.status === 'fulfilled') {
        const breakdown = a.value.distribution || a.value.approvalRate || a.value.breakdown || a.value.data || []
        const totalCount = breakdown.reduce((sum, r) => sum + (r.count ?? 0), 0) || 1
        const mapped = breakdown.map((row) => {
          const key = (row.status || row._id || 'unknown').toLowerCase()
          return {
            label: row.label || key.replace(/\b\w/g, (ch) => ch.toUpperCase()),
            pct: row.percentage ?? row.pct ?? ((row.count ?? 0) / totalCount) * 100,
            color: row.color || OUTCOME_COLOURS[key] || '#94a3b8',
            order: STATUS_ORDER[key] ?? 99
          }
        })
        mapped.sort((x, y) => x.order - y.order)
        setOutcomes(mapped)
      }

      // department-kpis → { kpis: [{ department, totalRequests, approved, ... }] }; derive approval rate.
      if (d.status === 'fulfilled') {
        const dept = d.value.kpis || d.value.departmentKpis || d.value.departments || d.value.data || []
        setDepartments(dept.map((row) => {
          const total = row.totalRequests ?? row.totalTasks ?? row.total ?? 0
          return {
            name: row.department || row._id || 'Other',
            pct: row.approvalRate ?? (total > 0 ? ((row.approved ?? 0) / total) * 100 : 0),
            totalTasks: total
          }
        }))
      }

      // sla-breaches → { series: [{ year, week, label, breaches, target }] }
      if (sla.status === 'fulfilled') {
        const list = sla.value.series || sla.value.slaBreaches || sla.value.data || []
        setSlaTrend(list.map((row) => ({
          week: row.week != null ? `W${row.week}` : (row.label ? row.label.split('-').pop() : (row._id || 'n/a')),
          value: row.breaches ?? row.count ?? row.value ?? 0
        })))
      }

      const firstReject = results.find((r) => r.status === 'rejected')
      if (firstReject) {
        const e = firstReject.reason
        if (e?.status === 403) {
          setError('Analytics requires Manager role or higher.')
        } else {
          setError(e?.message || 'Failed to load analytics')
        }
      }
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [range])

  const kpis = useMemo(() => {
    const completionAvg = completion.length
      ? (completion.reduce((s, c) => s + c.hours, 0) / completion.length).toFixed(1) + 'h'
      : '—'
    // Prefer the canonical approved/(approved+rejected) rate from /summary.
    const approvalPct = summary?.approvalRate ?? outcomes.find((o) => o.label.toLowerCase() === 'approved')?.pct
    const slaTotal = slaTrend.reduce((s, x) => s + x.value, 0)
    return [
      { label: 'AVG COMPLETION TIME', value: completionAvg, hint: 'Trigger to completion', icon: IconClock, iconClass: 'bg-indigo-50 text-indigo-600', accent: { bar: 'from-indigo-500 to-violet-500', chip: 'from-indigo-500 to-violet-600' } },
      { label: 'APPROVAL RATE',       value: approvalPct != null ? `${Number(approvalPct).toFixed(0)}%` : '—', hint: 'Approved of all decisions', icon: IconCheck, iconClass: 'bg-emerald-50 text-emerald-600', accent: { bar: 'from-emerald-500 to-teal-400', chip: 'from-emerald-500 to-teal-500' } },
      { label: 'SLA BREACHES',        value: summary?.slaBreaches ?? slaTotal, hint: 'Across selected range', icon: IconAlert, iconClass: 'bg-red-50 text-red-600', accent: { bar: 'from-rose-500 to-red-400', chip: 'from-rose-500 to-red-500' } }
    ]
  }, [completion, outcomes, slaTrend, summary])

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ...kpis.map((k) => [k.label, k.value]),
      [],
      ['Month', 'Avg completion (h)'],
      ...completion.map((c) => [c.month, c.hours]),
      [],
      ['Outcome', 'Percentage'],
      ...outcomes.map((o) => [o.label, `${o.pct.toFixed(1)}%`]),
      [],
      ['Department', 'Approval rate'],
      ...departments.map((d) => [d.name, `${d.pct.toFixed(1)}%`]),
      [],
      ['Week', 'SLA breaches'],
      ...slaTrend.map((s) => [s.week, s.value])
    ]
    const csv = rows
      .map((r) =>
        r.map((cell) => {
          const str = String(cell ?? '')
          return str.includes(',') ? `"${str.replaceAll('"', '""')}"` : str
        }).join(',')
      )
      .join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `analytics-${range.label.toLowerCase().replaceAll(' ', '-')}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const fileBase = `analytics-${range.label.toLowerCase().replaceAll(' ', '-')}`

  // Real multi-sheet .xlsx — one sheet per section so it opens cleanly in Excel.
  const exportXlsx = () => {
    const wb = XLSX.utils.book_new()
    const add = (name, rows) =>
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name)

    add('Summary', [['Metric', 'Value'], ...kpis.map((k) => [k.label, k.value])])
    add('Completion', [['Month', 'Avg completion (h)'], ...completion.map((c) => [c.month, Number(c.hours.toFixed(1))])])
    add('Outcomes', [['Outcome', 'Percentage'], ...outcomes.map((o) => [o.label, Number(o.pct.toFixed(1))])])
    if (departments.length) {
      add('Departments', [['Department', 'Approval rate (%)'], ...departments.map((d) => [d.name, Number(d.pct.toFixed(1))])])
    }
    if (slaTrend.length) {
      add('SLA Breaches', [['Week', 'Breaches'], ...slaTrend.map((s) => [s.week, s.value])])
    }
    XLSX.writeFile(wb, `${fileBase}.xlsx`)
  }

  // Tabular PDF report (jsPDF + autotable). autotable handles page breaks itself.
  const exportPdf = () => {
    const doc = new jsPDF()
    doc.setFontSize(16)
    doc.text('NetFlow — Analytics Report', 14, 18)
    doc.setFontSize(10)
    doc.setTextColor(120)
    doc.text(`Range: ${range.label}     Generated: ${new Date().toLocaleString()}`, 14, 25)
    doc.setTextColor(0)

    const section = (head, body, fillColor) => {
      autoTable(doc, {
        startY: (doc.lastAutoTable?.finalY ?? 30) + 8,
        head: [head],
        body,
        styles: { fontSize: 9 },
        headStyles: { fillColor },
      })
    }

    section(['Metric', 'Value'], kpis.map((k) => [k.label, String(k.value)]), [99, 102, 241])
    section(['Month', 'Avg completion (h)'], completion.map((c) => [c.month, c.hours.toFixed(1)]), [59, 130, 246])
    section(['Outcome', 'Percentage'], outcomes.map((o) => [o.label, `${o.pct.toFixed(1)}%`]), [34, 197, 94])
    if (departments.length) {
      section(['Department', 'Approval rate'], departments.map((d) => [d.name, `${d.pct.toFixed(1)}%`]), [139, 92, 246])
    }
    if (slaTrend.length) {
      section(['Week', 'SLA breaches'], slaTrend.map((s) => [s.week, String(s.value)]), [239, 68, 68])
    }
    doc.save(`${fileBase}.pdf`)
  }

  const actions = (
    <>
      <div className="hidden sm:inline-flex items-center gap-1 p-1 rounded-xl bg-gray-100 border border-gray-200" role="group" aria-label="Date range">
        {RANGES.map((r) => {
          const active = r.label === range.label
          return (
            <button
              key={r.label}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={active}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                active
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {r.label.replace('Last ', '')}
            </button>
          )
        })}
      </div>
      <Select
        value={range.label}
        onChange={(e) => setRange(RANGES.find((r) => r.label === e.target.value) || RANGES[1])}
        className="sm:hidden w-auto! py-2! text-sm"
        aria-label="Date range"
      >
        {RANGES.map((r) => <option key={r.label}>{r.label}</option>)}
      </Select>
      <ExportMenu
        onCsv={exportCsv}
        onXlsx={exportXlsx}
        onPdf={exportPdf}
        disabled={loading}
      />
    </>
  )

  return (
    <AppShell title="Analytics & reports" subtitle="Delivery, approval and SLA performance at a glance" actions={actions}>
      <div className="space-y-5 animate-slide-up">
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 animate-fade-in">
            {error}
          </div>
        )}

        {loading ? (
          <SkeletonCards count={3} className="lg:grid-cols-3!" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {kpis.map((k) => (
              <KpiCard
                key={k.label}
                label={k.label}
                value={k.value}
                hint={k.hint}
                icon={k.icon}
                accent={k.accent}
              />
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <CompletionTimeChart data={completion} loading={loading} />
          <OutcomeBreakdown outcomes={outcomes} departments={departments} loading={loading} />
        </div>

        <SlaBreachTrend data={slaTrend} loading={loading} />
      </div>
    </AppShell>
  )
}

export default Analytics
