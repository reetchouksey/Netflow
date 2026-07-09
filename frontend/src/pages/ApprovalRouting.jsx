// AI-01 - ApprovalRouting.jsx
// Visual preview for #01 Approval-Routing AI. Enter a request (submitter +
// category + amount) and see the approver chain the engine infers from the
// Delegation-of-Authority matrix + live org chart (POST /api/approval-routing/infer).
// Also shows the active DoA matrix so you can see policy and people side by side.

import React, { useEffect, useState } from 'react'
import AppShell from '../components/AppShell'
import { api } from '../utils/api'
import { useUser, initials } from '../utils/auth'
import { Button, Badge, Card, Field, Input, Select, Table, EmptyState } from '../components/ui'
import { IconSparkles, IconRouting } from '../components/icons'

const CATEGORIES = [
  { value: 'expense', label: 'Expense claim' },
  { value: 'po', label: 'Purchase Order / SOW' },
  { value: 'leave', label: 'Leave request' },
  { value: 'ANY', label: 'Other / generic' }
]

const DEPARTMENTS = ['HR', 'Finance', 'IT', 'Operations', 'Sales', 'Legal']

const SOURCE_BADGE = {
  llm: { label: 'AI inferred', tone: 'brand' },
  'llm+policy': { label: 'AI + policy floor', tone: 'blue' },
  fallback: { label: 'Deterministic fallback', tone: 'amber' },
  fallback_no_llm: { label: 'Deterministic (no LLM)', tone: 'amber' }
}

const AVATAR_PALETTE = [
  'bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700',
  'bg-purple-100 text-purple-700', 'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700', 'bg-indigo-100 text-indigo-700'
]
const colourForName = (name) => {
  let hash = 0
  for (const c of String(name || '')) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
}

const money = (n) => {
  const num = Number(n) || 0
  return num.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

function ChainStep({ step, isLast }) {
  const escalated = step.requiredRole && step.role && step.requiredRole !== step.role
  return (
    <li className="relative flex gap-4 pb-7 last:pb-0">
      {!isLast && <span className="absolute left-[13px] top-8 bottom-1 w-px bg-gray-200" aria-hidden="true" />}
      <span className="relative z-10 w-7 h-7 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/20">
        {step.order}
      </span>
      <div className="flex items-start gap-3 min-w-0 flex-1 -mt-0.5">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ring-2 ring-white shadow-sm ${colourForName(step.name)}`}>
          {initials(step.name)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-gray-900">{step.name}</span>
            <Badge tone="gray">{step.role}</Badge>
            {step.department && <span className="text-[11px] text-gray-400">{step.department}</span>}
            {escalated && (
              <Badge tone="amber">escalated · needed {step.requiredRole}</Badge>
            )}
          </div>
          {step.email && <div className="text-[11px] text-gray-500 mt-0.5">{step.email}</div>}
          {step.reason && <div className="text-xs text-gray-600 mt-0.5">{step.reason}</div>}
          {step.slaHours != null && <div className="text-[11px] text-gray-400 mt-0.5">SLA: {step.slaHours}h</div>}
        </div>
      </div>
    </li>
  )
}

export default function ApprovalRouting() {
  const me = useUser()

  const [users, setUsers] = useState([])
  const [status, setStatus] = useState(null)
  const [rules, setRules] = useState([])

  const [submitterId, setSubmitterId] = useState('')
  const [category, setCategory] = useState('expense')
  const [amount, setAmount] = useState(5000)
  const [department, setDepartment] = useState('')

  const [routing, setRouting] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api.get('/api/approval-routing/status').then((d) => { if (!cancelled) setStatus(d) }).catch(() => {})
    api.get('/api/approval-routing/doa?active=true').then((d) => { if (!cancelled) setRules(d.rules || []) }).catch(() => {})
    api.get('/api/users?limit=100').then((d) => {
      if (cancelled) return
      setUsers(d.users || [])
      if (me?._id) setSubmitterId((prev) => prev || String(me._id))
    }).catch(() => {})
    return () => { cancelled = true }
  }, [me?._id])

  const infer = async () => {
    setLoading(true)
    setError('')
    try {
      const body = { category, amount: Number(amount) || 0 }
      if (submitterId) body.submitterId = submitterId
      if (department) body.department = department
      const data = await api.post('/api/approval-routing/infer', body)
      setRouting(data.routing)
    } catch (e) {
      setError(e.message || 'Failed to infer approver chain')
      setRouting(null)
    } finally {
      setLoading(false)
    }
  }

  const badge = routing ? (SOURCE_BADGE[routing.source] || SOURCE_BADGE.fallback) : null

  const doaColumns = [
    {
      key: 'name',
      label: 'Rule',
      render: (r) => <span className="font-semibold text-gray-900">{r.name}</span>,
    },
    { key: 'department', label: 'Dept', render: (r) => r.department },
    { key: 'category', label: 'Category', render: (r) => r.category },
    {
      key: 'band',
      label: 'Amount band',
      cellClassName: 'whitespace-nowrap',
      render: (r) => `${money(r.minAmount)}${r.maxAmount == null ? '+' : ` – ${money(r.maxAmount)}`}`,
    },
    {
      key: 'chain',
      label: 'Approver chain',
      render: (r) => (r.approverChain || []).map((s) => s.role).join(' → ') || '—',
    },
  ]

  return (
    <AppShell
      title="AI Approval Routing"
      subtitle="Preview the approver chain inferred from the Delegation-of-Authority matrix + live org chart"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* request builder */}
        <Card className="p-5 animate-fade-in">
          <h2 className="text-sm font-bold text-gray-900 tracking-tight mb-4">Request</h2>

          <div className="space-y-4">
            <Field
              label="Submitter"
              hint="The chain usually starts with this person's direct manager."
            >
              <Select value={submitterId} onChange={(e) => setSubmitterId(e.target.value)}>
                <option value="">— Me ({me?.name || 'current user'}) —</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}{u.department ? ` · ${u.department}` : ''}{u.role?.name ? ` · ${u.role.name}` : ''}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </Select>
            </Field>

            <div>
              <Field label="Amount (USD)">
                <Input
                  type="number" min={0} value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[500, 5000, 50000].map((v) => (
                  <button
                    key={v} type="button" onClick={() => setAmount(v)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition ${
                      Number(amount) === v
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                    }`}
                  >
                    {money(v)}
                  </button>
                ))}
              </div>
            </div>

            <Field label="Department (optional)">
              <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
                <option value="">Auto (from submitter)</option>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
          </div>

          <Button
            icon={IconSparkles}
            loading={loading}
            onClick={infer}
            className="w-full mt-5"
          >
            {loading ? 'Inferring…' : 'Infer approver chain'}
          </Button>

          {error && (
            <div className="mt-3 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
          )}
        </Card>

        {/* result */}
        <Card className="lg:col-span-2 p-5 animate-fade-in">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-sm font-bold text-gray-900 tracking-tight">Inferred approver chain</h2>
            {badge && (
              <Badge tone={badge.tone}>
                {badge.label}{routing.model ? ` · ${routing.model}` : ''}
              </Badge>
            )}
          </div>

          {!routing ? (
            <EmptyState
              icon={IconRouting}
              title="No chain inferred yet"
              message="Configure a request and click Infer approver chain to preview who would need to approve it."
            />
          ) : (
            <div className="animate-slide-up">
              {routing.rule && (
                <div className="mb-4 text-xs text-gray-600 bg-gray-50 border border-gray-200/70 rounded-xl px-3.5 py-2.5">
                  Matched policy: <span className="font-semibold text-gray-900">{routing.rule.name}</span>
                  {' · '}band {routing.rule.band}
                  {routing.rule.requiredRoles?.length ? <> · requires {routing.rule.requiredRoles.join(' → ')}</> : null}
                </div>
              )}
              {routing.summary && <p className="mb-5 text-sm text-gray-700">{routing.summary}</p>}

              <ol>
                {routing.chain.map((step, idx) => (
                  <ChainStep key={step.order} step={step} isLast={idx === routing.chain.length - 1} />
                ))}
              </ol>
            </div>
          )}
        </Card>
      </div>

      {/* DoA matrix reference */}
      <div className="mt-8">
        <div className="flex items-center gap-2 mb-3 px-1">
          <h2 className="text-sm font-bold text-gray-900 tracking-tight">Delegation-of-Authority matrix</h2>
          <Badge tone="gray">{rules.length}</Badge>
        </div>
        {rules.length === 0 ? (
          <Card>
            <EmptyState
              icon={IconRouting}
              title="No DoA rules found"
              message={<>Run <span className="font-mono">npm run seed:doa</span> to load the policy matrix.</>}
            />
          </Card>
        ) : (
          <Table columns={doaColumns} rows={rules} rowKey={(r) => r._id} className="animate-fade-in" />
        )}
      </div>
    </AppShell>
  )
}
