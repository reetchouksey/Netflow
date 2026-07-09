// M3 - Phase 2 - AuditLog.jsx - Live audit trail from /api/audit-logs

import { useEffect, useMemo, useState } from 'react'
import AppShell from '../components/AppShell'
import { api, buildQuery } from '../utils/api'
import { relativeTime } from '../utils/adapters'
import { initials } from '../utils/auth'
import { Button, Card, Badge, SearchInput, Select, Table, Pagination, EmptyState, SkeletonRows } from '../components/ui'
import { IconDownload, IconAudit } from '../components/icons'

const ACTION_FILTERS = [
  { value: '',                   label: 'All actions' },
  { value: 'task_approved',      label: 'Task approved' },
  { value: 'task_rejected',      label: 'Task rejected' },
  { value: 'task_escalated',     label: 'Task escalated' },
  { value: 'task_assigned',      label: 'Task assigned' },
  { value: 'workflow_triggered', label: 'Workflow triggered' },
  { value: 'workflow_completed', label: 'Workflow completed' },
  { value: 'form_submitted',     label: 'Form submitted' },
  { value: 'form_published',     label: 'Form published' },
  { value: 'user_created',       label: 'User created' },
  { value: 'role_assigned',      label: 'Role assigned' }
]

// Action → Badge tone (UI kit tones: gray|brand|blue|green|amber|red|violet).
const ACTION_TONE = {
  task_approved:      'green',
  task_rejected:      'red',
  task_escalated:     'amber',
  task_assigned:      'blue',
  workflow_triggered: 'brand',
  workflow_completed: 'green',
  form_submitted:     'violet',
  form_published:     'violet',
  form_created:       'violet',
  workflow_created:   'brand',
  workflow_published: 'green',
  user_created:       'amber',
  role_assigned:      'amber',
  login:              'gray'
}

const titleCase = (s) =>
  String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

function AuditLog() {
  const [logs, setLogs] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [department, setDepartment] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const qs = buildQuery({
      page,
      limit: 25,
      search: search.trim() || undefined,
      action: actionFilter || undefined,
      department: department || undefined
    })
    api.get(`/api/audit-logs${qs}`)
      .then((data) => {
        if (cancelled) return
        setLogs(data.logs || [])
        setTotal(data.total ?? data.pagination?.total ?? (data.logs || []).length)
      })
      .catch((e) => {
        if (!cancelled) setError(e.status === 403 ? 'Audit log requires Manager role or higher.' : e.message)
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [page, search, actionFilter, department])

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / 25)), [total])

  const exportCsv = () => {
    const rows = [
      ['When', 'Actor', 'Action', 'Target', 'Department', 'Details'],
      ...logs.map((l) => [
        new Date(l.createdAt).toISOString(),
        l.userId?.name || 'system',
        l.action,
        l.targetEntity || '',
        l.userId?.department || '',
        l.details || ''
      ])
    ]
    const csv = rows
      .map((r) => r.map((c) => {
        const s = String(c ?? '')
        return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
      }).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-log-page-${page}.csv`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const actions = (
    <Button variant="secondary" size="md" icon={IconDownload} onClick={exportCsv}>
      Export CSV
    </Button>
  )

  const columns = [
    {
      key: 'actor',
      label: 'Actor',
      render: (l) => (
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 flex items-center justify-center text-[11px] font-semibold shrink-0">
            {l.userId?.name ? initials(l.userId.name) : 'SY'}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-gray-900 truncate">
              {l.userId?.name || 'System'}
            </span>
            {l.userId?.department && (
              <span className="block text-xs text-gray-400 truncate">{l.userId.department}</span>
            )}
          </span>
        </div>
      )
    },
    {
      key: 'action',
      label: 'Action',
      render: (l) => (
        <Badge tone={ACTION_TONE[l.action] || 'gray'} dot>
          {titleCase(l.action)}
        </Badge>
      )
    },
    {
      key: 'target',
      label: 'Target',
      render: (l) => (
        <span className="block max-w-[16rem]">
          {l.targetEntity
            ? <span className="text-sm font-medium text-gray-700 truncate block">{l.targetEntity}</span>
            : <span className="text-gray-300">—</span>}
        </span>
      )
    },
    {
      key: 'details',
      label: 'Details',
      render: (l) => (
        l.details
          ? <span className="block text-xs text-gray-500 max-w-[20rem] whitespace-pre-wrap break-words">{l.details}</span>
          : <span className="text-gray-300">—</span>
      )
    },
    {
      key: 'when',
      label: 'When',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (l) => (
        <span className="block">
          <span className="block text-xs font-medium text-gray-700 whitespace-nowrap">{relativeTime(l.createdAt)}</span>
          <span className="block text-[11px] text-gray-400 whitespace-nowrap mt-0.5">{new Date(l.createdAt).toLocaleString()}</span>
        </span>
      )
    }
  ]

  return (
    <AppShell
      title="Audit log"
      subtitle={`${total} ${total === 1 ? 'entry' : 'entries'}`}
      actions={actions}
    >
      <div className="space-y-4 animate-slide-up">
        {/* Filter toolbar */}
        <Card className="px-4 py-3.5">
          <div className="flex flex-col md:flex-row gap-3 md:items-center">
            <SearchInput
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Search target or details..."
              className="flex-1 max-w-xs"
            />
            <Select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setPage(1) }}
              className="md:w-48!"
              aria-label="Filter by action"
            >
              {ACTION_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </Select>
            <Select
              value={department}
              onChange={(e) => { setDepartment(e.target.value); setPage(1) }}
              className="md:w-48!"
              aria-label="Filter by department"
            >
              <option value="">All departments</option>
              {['HR', 'Finance', 'IT', 'Operations', 'Sales', 'Legal'].map((d) =>
                <option key={d} value={d}>{d}</option>
              )}
            </Select>
          </div>
        </Card>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 animate-fade-in">
            {error}
          </div>
        )}

        {loading ? (
          <SkeletonRows rows={8} />
        ) : (
          <Table
            columns={columns}
            rows={logs}
            rowKey={(l) => l._id}
            empty={
              <EmptyState
                icon={IconAudit}
                title="No entries match these filters"
                message="Try broadening your search, or clearing the action and department filters."
              />
            }
          />
        )}

        <Pagination page={page} totalPages={totalPages} onPage={setPage} />
      </div>
    </AppShell>
  )
}

export default AuditLog
