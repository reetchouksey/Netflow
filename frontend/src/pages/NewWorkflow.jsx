import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { workflowsStore, useWorkflows, WORKFLOW_CATEGORIES } from '../lib/workflowsStore'
import { useForms } from '../lib/formsStore'
import { useQuota } from '../lib/subscription'
import { api } from '../utils/api'
import AppShell from '../components/AppShell'
import QuotaNotice from '../components/QuotaNotice'
import { Button, Card, Badge, StatusBadge, Field, Input, Textarea, Select, Modal, ConfirmModal, toast } from '../components/ui'
import { IconCheck, IconChevronLeft, IconChevronRight, IconClose, IconWorkflows, IconAlert, IconEdit, IconExternal } from '../components/icons'
import NodeTypesSidebar from './WorkflowCanvas/NodeTypesSidebar'
import WorkflowEditor from './WorkflowCanvas/WorkflowEditor'
import NodeConfig from './WorkflowCanvas/NodeConfig'
import { NODE_DEFAULTS, NODE_STYLES, createNodeId } from './WorkflowCanvas/nodeStyles'

const STEPS = [
  { id: 1, label: 'Choose template' },
  { id: 2, label: 'Build workflow' },
  { id: 3, label: 'Settings & triggers' },
  { id: 4, label: 'Review & publish' },
]

const TEMPLATES = [
  {
    id: 'leave',
    title: 'Leave approval',
    subtitle: 'Employee → Manager → HR two-step leave flow',
    iconClass: 'bg-blue-50 text-blue-600',
    defaults: {
      name: 'Leave Approval Workflow',
      category: 'HR',
      description: 'Two-step leave request flow with manager and HR approval gates.',
      formHint: 'leave',
      nodes: [
        { id: 'n1', type: 'start', title: 'Form submitted', subtitle: 'Start trigger', x: 300, y: 20 },
        { id: 'n2', type: 'approval', title: 'Manager review', subtitle: 'Approval node · 24h SLA', x: 300, y: 120, approverRole: 'direct_manager', slaValue: 24, slaUnit: 'Hours', onBreach: 'Escalate to admin', sequential: true },
        { id: 'n3', type: 'condition', title: 'Decision', subtitle: 'Approved / Rejected', x: 300, y: 230, branches: ['Approved', 'Rejected'] },
        { id: 'n4', type: 'notify', title: 'Notify reject', subtitle: 'Email + in-app', x: 110, y: 340, channels: ['Email', 'In-app'] },
        { id: 'n5', type: 'approval', title: 'HR approval', subtitle: 'Approval node · 48h SLA', x: 470, y: 340, approverRole: 'hr_admin', slaValue: 48, slaUnit: 'Hours', onBreach: 'Escalate to admin' },
        { id: 'n6', type: 'end', title: 'Approved', subtitle: 'Generate PDF', x: 470, y: 440 },
      ],
      connections: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4', dashed: true },
        { from: 'n3', to: 'n5' },
        { from: 'n5', to: 'n6' },
      ],
    },
  },
  {
    id: 'expense',
    title: 'Expense reimbursement',
    subtitle: 'Submit receipts, manager sign-off, finance payout',
    iconClass: 'bg-emerald-50 text-emerald-600',
    defaults: {
      name: 'Expense Reimbursement',
      category: 'Finance',
      description: 'Receipt submission → manager approval → finance payout.',
      formHint: 'expense',
      nodes: [
        { id: 'n1', type: 'start', title: 'Form submitted', subtitle: 'Start trigger', x: 300, y: 20 },
        { id: 'n2', type: 'approval', title: 'Manager sign-off', subtitle: 'Approval node · 24h SLA', x: 300, y: 130, approverRole: 'direct_manager', slaValue: 24, slaUnit: 'Hours' },
        { id: 'n3', type: 'approval', title: 'Finance payout', subtitle: 'Approval node · 48h SLA', x: 300, y: 240, approverRole: 'finance_manager', slaValue: 48, slaUnit: 'Hours' },
        { id: 'n4', type: 'end', title: 'Reimbursed', subtitle: 'Generate PDF', x: 300, y: 350 },
      ],
      connections: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4' },
      ],
    },
  },
  {
    id: 'it',
    title: 'IT access request',
    subtitle: 'Software / hardware provisioning approval',
    iconClass: 'bg-purple-50 text-purple-600',
    defaults: {
      name: 'IT Access Request',
      category: 'IT',
      description: 'Software / hardware provisioning approval flow.',
      formHint: 'access',
      nodes: [
        { id: 'n1', type: 'start', title: 'Form submitted', subtitle: 'Start trigger', x: 300, y: 20 },
        { id: 'n2', type: 'approval', title: 'Manager approval', subtitle: 'Approval node · 24h SLA', x: 300, y: 130, approverRole: 'direct_manager', slaValue: 24, slaUnit: 'Hours' },
        { id: 'n3', type: 'approval', title: 'IT provisioning', subtitle: 'Approval node · 24h SLA', x: 300, y: 240, approverRole: 'it_manager', slaValue: 24, slaUnit: 'Hours' },
        { id: 'n4', type: 'notify', title: 'Notify requester', subtitle: 'Email + in-app', x: 300, y: 350, channels: ['Email', 'In-app'] },
        { id: 'n5', type: 'end', title: 'Access granted', subtitle: 'Finish', x: 300, y: 450 },
      ],
      connections: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4' },
        { from: 'n4', to: 'n5' },
      ],
    },
  },
  {
    id: 'po',
    title: 'Purchase order',
    subtitle: 'Multi-tier PO approval with CFO escalation',
    iconClass: 'bg-amber-50 text-amber-600',
    defaults: {
      name: 'Purchase Order',
      category: 'Finance',
      description: 'Multi-tier PO approval with CFO escalation over $10k.',
      formHint: 'purchase',
      nodes: [
        { id: 'n1', type: 'start', title: 'PO submitted', subtitle: 'Start trigger', x: 300, y: 20 },
        { id: 'n2', type: 'approval', title: 'Dept head approval', subtitle: 'Approval node · 24h SLA', x: 300, y: 130, approverRole: 'direct_manager', slaValue: 24, slaUnit: 'Hours' },
        { id: 'n3', type: 'condition', title: 'Amount > $10k?', subtitle: 'Branch logic', x: 300, y: 240, branches: ['Yes', 'No'] },
        { id: 'n4', type: 'approval', title: 'CFO approval', subtitle: 'Approval node · 48h SLA', x: 470, y: 350, approverRole: 'ceo', slaValue: 48, slaUnit: 'Hours' },
        { id: 'n5', type: 'end', title: 'PO issued', subtitle: 'Generate PDF', x: 300, y: 460 },
      ],
      connections: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4' },
        { from: 'n3', to: 'n5', dashed: true },
        { from: 'n4', to: 'n5' },
      ],
    },
  },
  {
    id: 'onboarding',
    title: 'Onboarding checklist',
    subtitle: 'New hire document collection and sign-offs',
    iconClass: 'bg-pink-50 text-pink-600',
    defaults: {
      name: 'Onboarding Checklist',
      category: 'HR',
      description: 'New hire document collection and sign-offs.',
      formHint: 'onboarding',
      nodes: [
        { id: 'n1', type: 'start', title: 'New hire created', subtitle: 'Start trigger', x: 300, y: 20 },
        { id: 'n2', type: 'notify', title: 'Send docs to hire', subtitle: 'Email + in-app', x: 300, y: 130, channels: ['Email', 'In-app'] },
        { id: 'n3', type: 'approval', title: 'HR verification', subtitle: 'Approval node · 24h SLA', x: 300, y: 240, approverRole: 'hr_manager', slaValue: 24, slaUnit: 'Hours' },
        { id: 'n4', type: 'timer', title: 'Wait 24h', subtitle: 'Delay', x: 300, y: 350, waitValue: 24, waitUnit: 'Hours' },
        { id: 'n5', type: 'end', title: 'Onboarded', subtitle: 'Finish', x: 300, y: 450 },
      ],
      connections: [
        { from: 'n1', to: 'n2' },
        { from: 'n2', to: 'n3' },
        { from: 'n3', to: 'n4' },
        { from: 'n4', to: 'n5' },
      ],
    },
  },
  {
    id: 'scratch',
    title: 'Start from scratch',
    subtitle: 'Build a custom workflow from an empty canvas',
    iconClass: 'bg-gray-100 text-gray-500',
    defaults: {
      name: '',
      category: 'HR',
      description: '',
      formHint: '',
      nodes: [
        { id: 'n1', type: 'start', title: 'Form submitted', subtitle: 'Start trigger', x: 300, y: 40 },
        { id: 'n2', type: 'end', title: 'Completed', subtitle: 'Finish', x: 300, y: 440 },
      ],
      connections: [{ from: 'n1', to: 'n2' }],
    },
  },
]

// Category + department lists mirror the backend enums exactly
// (User.department / Workflow.department). Using anything else here
// silently fails Mongoose validation on POST /api/workflows.
const CATEGORIES = WORKFLOW_CATEGORIES
const DEPARTMENTS = WORKFLOW_CATEGORIES

// 'Manual trigger only' saves the linked form submission but does NOT auto-fire
// the workflow — it can be started later via the execute endpoint instead.
const TRIGGER_OPTIONS = [
  'Every form submission',
  'Manual trigger only',
]

const SUBMITTER_OPTIONS = ['All employees', 'Managers only', 'Specific people']

const SLA_OPTIONS = ['Always', 'After first breach', 'Never']

function StepIndicator({ current }) {
  return (
    <div className="shrink-0 animate-fade-in">
      <ol className="flex items-center gap-2 sm:gap-3 bg-white border border-gray-200/80 rounded-2xl shadow-card px-4 sm:px-6 py-3.5">
        {STEPS.map((s, i) => {
          const isCurrent = current === s.id
          const isDone = current > s.id
          return (
            <React.Fragment key={s.id}>
              <li className="flex items-center gap-2.5 shrink-0">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200 ${
                    isDone
                      ? 'bg-indigo-600 text-white'
                      : isCurrent
                      ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30 ring-4 ring-indigo-50'
                      : 'bg-white border border-gray-200 text-gray-400'
                  }`}
                >
                  {isDone ? <IconCheck className="w-3.5 h-3.5" strokeWidth={3} /> : s.id}
                </span>
                <span
                  className={`text-sm hidden md:block whitespace-nowrap ${
                    isCurrent
                      ? 'font-semibold text-gray-900'
                      : isDone
                      ? 'font-medium text-gray-600'
                      : 'text-gray-400'
                  }`}
                >
                  {s.label}
                </span>
              </li>
              {i < STEPS.length - 1 && (
                <li
                  aria-hidden="true"
                  className={`flex-1 h-0.5 min-w-4 rounded-full transition-colors duration-300 ${
                    isDone ? 'bg-indigo-400' : 'bg-gray-200'
                  }`}
                />
              )}
            </React.Fragment>
          )
        })}
      </ol>
    </div>
  )
}

const TEMPLATE_CATEGORY_TONES = {
  HR: 'blue',
  Finance: 'green',
  IT: 'violet',
}

function Step1Template({ selected, onSelect }) {
  return (
    <div className="max-w-4xl mx-auto animate-slide-up">
      <h2 className="text-xl font-bold text-gray-900 tracking-tight">Choose a template to start with</h2>
      <p className="text-sm text-gray-500 mt-1 mb-6">
        Pick a pre-built workflow or start from scratch. You can customise everything in the next step.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TEMPLATES.map((t) => {
          const isSelected = selected === t.id
          const isScratch = t.id === 'scratch'
          return (
            <Card
              key={t.id}
              hover
              className={`relative overflow-hidden ${
                isSelected ? 'ring-2 ring-indigo-300 border-indigo-300' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(t.id)}
                className="w-full text-left p-5 focus:outline-none"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${t.iconClass}`}>
                    <IconWorkflows className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2">
                    {!isScratch && t.defaults.category && (
                      <Badge tone={TEMPLATE_CATEGORY_TONES[t.defaults.category] || 'gray'}>
                        {t.defaults.category}
                      </Badge>
                    )}
                    {isScratch && <Badge tone="gray">Blank</Badge>}
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/30 animate-scale-in">
                        <IconCheck className="w-3 h-3" strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </div>
                <p className="font-semibold text-gray-900">{t.title}</p>
                <p className="text-sm text-gray-500 mt-1 leading-relaxed">{t.subtitle}</p>
                {!isScratch && (
                  <p className="text-[11px] text-gray-400 mt-2.5 font-medium">
                    {t.defaults.nodes.length} steps · {t.defaults.connections.length} connections
                  </p>
                )}
              </button>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

// "Tail" = best node to extend the chain from when the user clicks a node
// type in the palette. Preference: the currently-selected node, else the most
// recently added non-end node, else the last node, else nothing. We never
// extend out of an `end` node because by definition the flow has finished.
const pickTailNode = (nodes, selectedNodeId) => {
  if (nodes.length === 0) return null
  if (selectedNodeId) {
    const sel = nodes.find((n) => n.id === selectedNodeId)
    if (sel && sel.type !== 'end') return sel
  }
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i].type !== 'end') return nodes[i]
  }
  return nodes[nodes.length - 1]
}

function Step2Builder({ data, setData, fullHeight = false }) {
  const { nodes, connections, selectedNodeId } = data
  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null

  const selectNode = (id) => setData((d) => ({ ...d, selectedNodeId: id }))

  const updateNode = (updated) =>
    setData((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === updated.id ? updated : n)) }))

  const moveNode = (id, x, y) =>
    setData((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) }))

  const resizeNode = (id, width, height) =>
    setData((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, width, height } : n)) }))

  const deleteNode = (id) =>
    setData((d) => ({
      ...d,
      nodes: d.nodes.filter((n) => n.id !== id),
      connections: d.connections.filter((c) => c.from !== id && c.to !== id),
      selectedNodeId: d.selectedNodeId === id ? null : d.selectedNodeId,
    }))

  // Drag-and-drop from the palette: place exactly where the user dropped it,
  // no auto-connect (user is positioning manually).
  const addNodeAt = (type, x, y) => {
    const def = NODE_DEFAULTS[type] || {}
    const id = createNodeId()
    const node = { id, type, x, y, ...def }
    setData((d) => ({ ...d, nodes: [...d.nodes, node], selectedNodeId: id }))
  }

  // Click from the palette: smart insert. Drops below the tail node and
  // auto-connects from it so a click stream builds a chain step by step.
  const addNodeAfterTail = (type) => {
    const def = NODE_DEFAULTS[type] || {}
    const id = createNodeId()

    setData((d) => {
      const tail = pickTailNode(d.nodes, d.selectedNodeId)
      const x = tail ? tail.x : 300
      // Flow new nodes straight down with comfortable spacing. The canvas is a
      // large pannable world, so we only cap near the world's bottom.
      const y = tail ? Math.min(tail.y + 140, 5600) : 40
      const node = { id, type, x, y, ...def }

      // Skip auto-connect if the tail already has an outgoing edge to avoid
      // silently inserting a stray branch — user can wire it manually.
      const tailHasOutgoing =
        tail && d.connections.some((c) => c.from === tail.id)

      const nextConnections =
        tail && !tailHasOutgoing
          ? [...d.connections, { from: tail.id, to: id }]
          : d.connections

      return {
        ...d,
        nodes: [...d.nodes, node],
        connections: nextConnections,
        selectedNodeId: id,
      }
    })
  }

  const addConnection = (conn) =>
    setData((d) => ({ ...d, connections: [...d.connections, conn] }))

  const deleteConnection = (idx) =>
    setData((d) => ({ ...d, connections: d.connections.filter((_, i) => i !== idx) }))

  const setConnections = (next) =>
    setData((d) => ({ ...d, connections: typeof next === 'function' ? next(d.connections) : next }))

  return (
    <div className={`bg-white border border-gray-200/80 rounded-2xl shadow-card overflow-hidden animate-fade-in ${fullHeight ? 'h-full flex flex-col' : ''}`}>
      <div className={`flex min-h-0 ${fullHeight ? 'flex-1' : 'h-[640px]'}`}>
        <NodeTypesSidebar onAddNode={addNodeAfterTail} />
        <WorkflowEditor
          nodes={nodes}
          connections={connections}
          selectedNodeId={selectedNodeId}
          onSelectNode={selectNode}
          onMoveNode={moveNode}
          onResizeNode={resizeNode}
          onDropNewNode={addNodeAt}
          onDeleteNode={deleteNode}
          onAddConnection={addConnection}
          onDeleteConnection={deleteConnection}
        />
        <NodeConfig
          node={selectedNode}
          onChange={updateNode}
          nodes={nodes}
          connections={connections}
          onConnectionsChange={setConnections}
        />
      </div>
    </div>
  )
}

function Section({ title, subtitle, actions, children }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-gray-100 bg-gray-50/60">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      <div className="p-5 space-y-4">{children}</div>
    </Card>
  )
}

function Step3Settings({ data, setData, forms }) {
  const { settings } = data
  const update = (patch) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
  const updateAdvanced = (patch) =>
    setData((d) => ({
      ...d,
      settings: { ...d.settings, advanced: { ...d.settings.advanced, ...patch } },
    }))

  // Active users for the "Specific people" initiator picker.
  const [users, setUsers] = useState([])
  useEffect(() => {
    let cancelled = false
    api
      .get('/api/users?isActive=true&limit=100')
      .then((d) => { if (!cancelled) setUsers(d.users || []) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const allowedInitiators = settings.allowedInitiators || []
  const addInitiator = (id) => {
    if (id && !allowedInitiators.includes(id)) {
      update({ allowedInitiators: [...allowedInitiators, id] })
    }
  }
  const removeInitiator = (id) =>
    update({ allowedInitiators: allowedInitiators.filter((x) => x !== id) })

  const visibleTo = settings.visibleTo || []
  const addVisiblePerson = (id) => {
    if (id && !visibleTo.includes(id)) update({ visibleTo: [...visibleTo, id] })
  }
  const removeVisiblePerson = (id) =>
    update({ visibleTo: visibleTo.filter((x) => x !== id) })

  const publishedForms = forms.filter((f) => f.status === 'Published')

  const toggleDept = (dept) => {
    const has = settings.visibleDepartments.includes(dept)
    update({
      visibleDepartments: has
        ? settings.visibleDepartments.filter((d) => d !== dept)
        : [...settings.visibleDepartments, dept],
    })
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Settings &amp; triggers</h2>
        <p className="text-sm text-gray-500 mt-1">
          Configure global settings, form linkage, and access for this workflow.
        </p>
      </div>

      <Section title="Basic info" subtitle="Name and categorise this workflow">
        <Field label="Workflow name">
          <Input
            type="text"
            value={settings.name}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="e.g. Leave Approval Workflow"
          />
        </Field>
        <Field label="Description">
          <Textarea
            rows={3}
            value={settings.description}
            onChange={(e) => update({ description: e.target.value })}
            className="resize-none"
          />
        </Field>
        <Field label="Category">
          <Select
            value={settings.category}
            onChange={(e) => update({ category: e.target.value })}
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Form & trigger linkage" subtitle="Which form starts this workflow, and when">
        <Field
          label="Linked form"
          error={
            publishedForms.length === 0
              ? 'No published forms yet. Create one in Forms first, then come back.'
              : undefined
          }
        >
          <Select
            value={settings.linkedFormId || ''}
            onChange={(e) => update({ linkedFormId: e.target.value || null })}
          >
            <option value="">— Select a published form —</option>
            {publishedForms.map((f) => (
              <option key={f.id} value={f.id}>{f.title}</option>
            ))}
          </Select>
        </Field>
        <Field label="Trigger on">
          <Select
            value={settings.triggerOn}
            onChange={(e) => update({ triggerOn: e.target.value })}
          >
            {TRIGGER_OPTIONS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={settings.preventDuplicates}
            onChange={(e) => update({ preventDuplicates: e.target.checked })}
            className="w-4 h-4 rounded border-gray-300 accent-indigo-600"
          />
          Prevent duplicate submissions per user per day
        </label>
      </Section>

      <Section title="Access & permissions" subtitle="Control who can start and see this workflow">
        <Field label="Who can submit">
          <Select
            value={settings.whoCanSubmit}
            onChange={(e) => update({ whoCanSubmit: e.target.value })}
          >
            {SUBMITTER_OPTIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>

        {settings.whoCanSubmit === 'Specific people' && (
          <div className="space-y-2 animate-fade-in">
            <Select
              value=""
              onChange={(e) => { addInitiator(e.target.value); e.target.value = '' }}
            >
              <option value="">+ Add a person…</option>
              {users
                .filter((u) => !allowedInitiators.includes(String(u._id)))
                .map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}{u.department ? ` · ${u.department}` : ''}
                  </option>
                ))}
            </Select>

            {allowedInitiators.length === 0 ? (
              <p className="text-[11px] text-amber-600 flex items-center gap-1.5">
                <IconAlert className="w-3.5 h-3.5 shrink-0" />
                Add at least one person — otherwise anyone who can see the form can start it.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {allowedInitiators.map((id) => {
                  const u = users.find((x) => String(x._id) === String(id))
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 text-xs font-medium rounded-full ring-1 ring-inset ring-indigo-600/10 bg-indigo-50 text-indigo-700"
                    >
                      {u ? u.name : 'Unknown user'}
                      <button
                        type="button"
                        onClick={() => removeInitiator(id)}
                        className="w-4 h-4 rounded-full hover:bg-indigo-200 flex items-center justify-center text-indigo-500 transition"
                        aria-label={`Remove ${u ? u.name : 'user'}`}
                      >
                        <IconClose className="w-2.5 h-2.5" strokeWidth={2.5} />
                      </button>
                    </span>
                  )
                })}
              </div>
            )}
            <p className="text-[11px] text-gray-400">
              Only these people can submit the linked form and start this workflow.
            </p>
          </div>
        )}

        <Field label="Visibility" hint="Who can see and open this form.">
          <Select
            value={settings.visibility}
            onChange={(e) => update({ visibility: e.target.value })}
          >
            <option value="company">Company-wide (everyone)</option>
            <option value="departments">Specific departments</option>
            <option value="people">Specific people</option>
          </Select>
        </Field>

        {settings.visibility === 'departments' && (
          <div className="flex flex-wrap gap-2 animate-fade-in">
            {DEPARTMENTS.map((d) => {
              const on = settings.visibleDepartments.includes(d)
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDept(d)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full border transition flex items-center gap-1.5 ${
                    on
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/10'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full flex items-center justify-center transition ${
                      on ? 'bg-indigo-600 text-white' : 'border border-gray-300'
                    }`}
                  >
                    {on && <IconCheck className="w-2 h-2" strokeWidth={3.5} />}
                  </span>
                  {d}
                </button>
              )
            })}
          </div>
        )}

        {settings.visibility === 'people' && (
          <div className="space-y-2 animate-fade-in">
            <Select
              value=""
              onChange={(e) => {
                addVisiblePerson(e.target.value)
                e.target.value = ''
              }}
            >
              <option value="">+ Add a person…</option>
              {users
                .filter((u) => !visibleTo.includes(String(u._id)))
                .map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                    {u.department ? ` · ${u.department}` : ''}
                  </option>
                ))}
            </Select>

            {visibleTo.length === 0 ? (
              <p className="text-[11px] text-amber-600 flex items-center gap-1.5">
                <IconAlert className="w-3.5 h-3.5 shrink-0" />
                Add at least one person, otherwise the form stays visible to everyone.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {visibleTo.map((id) => {
                  const u = users.find((x) => String(x._id) === String(id))
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 text-xs font-medium rounded-full ring-1 ring-inset ring-indigo-600/10 bg-indigo-50 text-indigo-700"
                    >
                      {u ? u.name : 'Unknown user'}
                      <button
                        type="button"
                        onClick={() => removeVisiblePerson(id)}
                        className="w-4 h-4 rounded-full hover:bg-indigo-200 flex items-center justify-center text-indigo-500 transition"
                        aria-label="Remove person"
                      >
                        <IconClose className="w-2.5 h-2.5" strokeWidth={2.5} />
                      </button>
                    </span>
                  )
                })}
              </div>
            )}
            <p className="text-[11px] text-gray-400">Only these people can see and open this form.</p>
          </div>
        )}

        <Field label="Notify admin on SLA breach">
          <Select
            value={settings.notifyOnSlaBreach}
            onChange={(e) => update({ notifyOnSlaBreach: e.target.value })}
          >
            {SLA_OPTIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
      </Section>

      <Section title="Advanced options" subtitle="Fine-tune request lifecycle behaviour">
        {[
          { key: 'allowCancel', label: 'Allow submitter to cancel pending request' },
          { key: 'autoPdf', label: 'Auto-generate PDF on workflow completion' },
        ].map((opt) => (
          <label
            key={opt.key}
            className="flex items-center justify-between text-sm text-gray-700 cursor-pointer select-none"
          >
            <span>{opt.label}</span>
            <input
              type="checkbox"
              checked={!!settings.advanced[opt.key]}
              onChange={(e) => updateAdvanced({ [opt.key]: e.target.checked })}
              className="w-4 h-4 rounded border-gray-300 accent-indigo-600"
            />
          </label>
        ))}
      </Section>
    </div>
  )
}

// Renders one row of node chips joined by arrows. `muted` = smaller styling,
// used for the rejected-branch sub-lines shown beneath the main flow.
function PreviewChips({ path, muted = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {path.map((n, i) => {
        const s = NODE_STYLES[n.type] || NODE_STYLES.start
        return (
          <React.Fragment key={n.id}>
            <span
              className={`rounded-lg border font-medium shadow-sm ${s.card} ${s.title} ${
                muted ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'
              }`}
            >
              {n.title}
            </span>
            {i < path.length - 1 && <span className="text-gray-300">→</span>}
          </React.Fragment>
        )
      })}
    </div>
  )
}

function Step4Review({ data, forms }) {
  const { settings, nodes, connections } = data
  const { main: mainPath, branches, orphans } = useMemo(
    () => buildPreviewPaths(nodes, connections),
    [nodes, connections]
  )
  const slaPolicy = useMemo(() => {
    const approvals = nodes.filter((n) => n.type === 'approval')
    if (approvals.length === 0) return 'No SLA defined'
    return approvals
      .map((a) => `${a.slaValue ?? 24}${(a.slaUnit || 'Hours')[0].toLowerCase()} ${a.title}`)
      .join(' · ')
  }, [nodes])

  const linkedFormTitle = useMemo(() => {
    if (!settings.linkedFormId) return 'None'
    const f = forms.find((x) => x.id === settings.linkedFormId)
    return f ? f.title : '(form not found)'
  }, [forms, settings.linkedFormId])

  const hasApprover = (n) => !!(n.approverId || n.approverRole || n.approver)

  const flowProblems = graphIssues(nodes, connections)

  const checklist = [
    { label: 'Linked form is selected and published', ok: !!settings.linkedFormId },
    {
      label: 'All approval, submit & review nodes have an assigned owner',
      ok: nodes.filter((n) => n.type === 'approval' || n.type === 'submit' || n.type === 'review').every(hasApprover),
    },
    {
      label: 'SLA deadlines configured on all approval nodes',
      ok: nodes.filter((n) => n.type === 'approval').every((n) => !!n.slaValue),
    },
    {
      label: 'Every step is connected (Decision branches, approvals → next, no orphans)',
      ok: flowProblems.length === 0,
    },
    { label: 'Email notification templates selected', ok: true },
  ]

  const connectionsCount = connections?.length ?? 0

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Review &amp; publish</h2>
        <p className="text-sm text-gray-500 mt-1">
          Everything looks good. Review the summary below, then hit Publish.
        </p>
      </div>

      <Section title="Workflow summary" actions={<StatusBadge status="Draft" />}>
        <dl className="grid grid-cols-3 gap-y-2.5 text-sm">
          {[
            ['Name', settings.name || '(unnamed)'],
            ['Category', settings.category],
            ['Linked form', linkedFormTitle],
            ['Trigger', settings.triggerOn],
            ['Visibility',
              settings.visibility === 'company'
                ? 'Company-wide'
                : settings.visibility === 'departments'
                  ? (settings.visibleDepartments.join(', ') || 'No departments')
                  : `${(settings.visibleTo || []).length} specific ${(settings.visibleTo || []).length === 1 ? 'person' : 'people'}`],
            ['Who can submit', settings.whoCanSubmit],
            ...(settings.whoCanSubmit === 'Specific people'
              ? [[
                  'Initiators',
                  (settings.allowedInitiators || []).length
                    ? `${settings.allowedInitiators.length} specific ${settings.allowedInitiators.length === 1 ? 'person' : 'people'}`
                    : 'None selected',
                ]]
              : []),
            ['SLA policy', slaPolicy],
            [
              'PDF generation',
              settings.advanced.autoPdf ? 'Enabled on completion' : 'Disabled',
            ],
          ].map(([k, v]) => (
            <React.Fragment key={k}>
              <dt className="col-span-1 text-gray-500">{k}</dt>
              <dd className="col-span-2 font-medium text-gray-800">{v}</dd>
            </React.Fragment>
          ))}
        </dl>
      </Section>

      <Section
        title="Workflow canvas preview"
        actions={
          <Badge tone="gray">{nodes.length} nodes · {connectionsCount} connections</Badge>
        }
      >
        {/* Main (approved) flow rendered inline; each Decision's rejected branch
            drops straight DOWN from its Decision chip (↓) so the split reads
            top-to-bottom (e.g. Decision ↓ Notify → End) instead of as a
            left-side sub-line. */}
        <div className="flex flex-wrap items-start gap-2">
          {mainPath.map((n, i) => {
            const s = NODE_STYLES[n.type] || NODE_STYLES.start
            const branch = branches.find((b) => b[0]?.id === n.id)
            return (
              <React.Fragment key={n.id}>
                <div className="flex flex-col items-center gap-1">
                  <span className={`px-3 py-1.5 rounded-lg border text-sm font-medium shadow-sm ${s.card} ${s.title}`}>
                    {n.title}
                  </span>
                  {branch && (
                    <div className="flex flex-col items-center gap-1 mt-1">
                      <span className="text-rose-400 leading-none">↓</span>
                      <span className="text-[10px] font-semibold text-rose-500 uppercase tracking-wide">reject</span>
                      <PreviewChips path={branch.slice(1)} muted />
                    </div>
                  )}
                </div>
                {i < mainPath.length - 1 && <span className="text-gray-300 leading-9">→</span>}
              </React.Fragment>
            )
          })}
        </div>
        {orphans.length > 0 && (
          <div className="mt-3 pl-2">
            <p className="text-[11px] font-semibold text-amber-600 mb-1.5 flex items-center gap-1.5">
              <IconAlert className="w-3.5 h-3.5" />
              Not connected to the flow
            </p>
            <PreviewChips path={orphans} muted />
          </div>
        )}
      </Section>

      <Section title="Checklist before publishing">
        <ul className="-my-2">
          {checklist.map((c) => (
            <li key={c.label} className="flex items-center gap-2.5 py-2.5 border-b border-gray-100 last:border-0">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  c.ok ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                }`}
              >
                {c.ok ? (
                  <IconCheck className="w-3 h-3" strokeWidth={3} />
                ) : (
                  <IconAlert className="w-3 h-3" strokeWidth={2.5} />
                )}
              </span>
              <span className="text-sm text-gray-700">{c.label}</span>
            </li>
          ))}
        </ul>
      </Section>

      {flowProblems.length > 0 && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 animate-fade-in">
          <p className="font-semibold mb-1.5 flex items-center gap-2">
            <IconAlert className="w-4 h-4 shrink-0" />
            Fix these before publishing:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            {flowProblems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
        Publishing will make this workflow live immediately. Existing form submissions will be
        routed through this workflow. You can pause or unpublish at any time from the workflow list.
      </div>
    </div>
  )
}

function NewWorkflow() {
  const navigate = useNavigate()
  const { id: editId } = useParams()
  const isEditMode = !!editId
  const forms = useForms()
  // Editing an existing workflow consumes nothing new, so only creates are capped.
  const quota = useQuota('workflows', useWorkflows().length)
  // Edit mode starts at the canvas (step 2); create mode starts at template picker (step 1).
  const [step, setStep] = useState(isEditMode ? 2 : 1)
  const [publishing, setPublishing] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [publishError, setPublishError] = useState('')
  const [loadError, setLoadError] = useState('')

  // Unsaved-changes tracking + dialogs.
  const [dirty, setDirty] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [dupPrompt, setDupPrompt] = useState(null) // { publish: bool } | null
  const [fullscreen, setFullscreen] = useState(false)

  const [data, setData] = useState(() => {
    const tpl = TEMPLATES.find((t) => t.id === 'scratch')
    return {
      template: 'scratch',
      nodes: tpl.defaults.nodes.map((n) => ({ ...n })),
      connections: tpl.defaults.connections.map((c) => ({ ...c })),
      selectedNodeId: null,
      settings: {
        name: '',
        description: '',
        category: 'HR',
        linkedFormId: null,
        triggerOn: 'Every form submission',
        preventDuplicates: true,
        whoCanSubmit: 'All employees',
        visibleDepartments: [...WORKFLOW_CATEGORIES],
        allowedInitiators: [],
        visibility: 'company',
        visibleTo: [],
        notifyOnSlaBreach: 'Always',
        advanced: {
          allowCancel: false,
          autoPdf: true,
        },
      },
    }
  })

  // Any user edit marks the workflow dirty (drives the unsaved-changes guard).
  const updateData = useCallback((updater) => {
    setDirty(true)
    setData(updater)
  }, [])

  // Warn before closing/refreshing the tab with unsaved changes.
  useEffect(() => {
    const handler = (e) => {
      if (!dirty) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  // Esc exits fullscreen.
  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e) => { if (e.key === 'Escape') setFullscreen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])

  // In edit mode, fetch the existing workflow and populate the form state.
  useEffect(() => {
    if (!editId) return
    ;(async () => {
      try {
        const { workflow } = await api.get(`/api/workflows/${editId}`)
        const nodes = deserializeNodes(workflow.nodes)
        const connections = deserializeEdges(workflow.edges)
        setData((d) => ({
          ...d,
          nodes,
          connections,
          settings: {
            ...d.settings,
            name: workflow.title || '',
            description: workflow.description || '',
            category: workflow.department || 'HR',
            linkedFormId: workflow.linkedFormId || null,
            whoCanSubmit: SUBMITTER_OPTIONS.includes(workflow.access?.whoCanSubmit)
              ? workflow.access.whoCanSubmit
              : d.settings.whoCanSubmit,
            visibleDepartments: workflow.access?.departments?.length
              ? workflow.access.departments
              : d.settings.visibleDepartments,
            allowedInitiators: (workflow.access?.allowedInitiators || []).map((x) => String(x)),
            visibility:
              workflow.access?.visibility ||
              (workflow.access?.departments?.length ? 'departments' : 'company'),
            visibleTo: (workflow.access?.visibleTo || []).map((x) => String(x)),
            triggerOn: TRIGGER_OPTIONS.includes(workflow.triggerOn)
              ? workflow.triggerOn
              : d.settings.triggerOn,
            preventDuplicates: workflow.preventDuplicates === true,
            notifyOnSlaBreach: workflow.notifyOnSlaBreach || d.settings.notifyOnSlaBreach,
            advanced: {
              ...d.settings.advanced,
              allowCancel: workflow.advanced?.allowCancel === true,
              autoPdf: workflow.advanced?.autoPdf === true,
            },
          },
        }))
        // Freshly loaded server state is not a user edit.
        setDirty(false)
      } catch (err) {
        setLoadError(err.message || 'Could not load workflow')
      }
    })()
  }, [editId])

  const applyTemplate = (templateId) => {
    const tpl = TEMPLATES.find((t) => t.id === templateId)
    // Try to auto-select a published form whose title matches the hint.
    const hint = (tpl.defaults.formHint || '').toLowerCase()
    const matched = hint
      ? forms.find(
          (f) => f.status === 'Published' && f.title.toLowerCase().includes(hint)
        )
      : null

    updateData((d) => ({
      ...d,
      template: templateId,
      nodes: tpl.defaults.nodes.map((n) => ({ ...n })),
      connections: tpl.defaults.connections.map((c) => ({ ...c })),
      selectedNodeId: null,
      settings: {
        ...d.settings,
        name: tpl.defaults.name || d.settings.name,
        category: tpl.defaults.category || d.settings.category,
        description: tpl.defaults.description || d.settings.description,
        linkedFormId: matched ? matched.id : d.settings.linkedFormId,
      },
    }))
  }

  const workflowName = data.settings.name?.trim() || ''

  const leave = () => navigate('/workflows')

  const handleCancel = () => {
    if (dirty) setCancelOpen(true)
    else leave()
  }

  const openRename = () => {
    setRenameValue(data.settings.name || '')
    setRenameOpen(true)
  }
  const commitRename = () => {
    const next = renameValue.trim()
    if (!next) {
      toast.error('Workflow name cannot be empty.')
      return
    }
    updateData((d) => ({ ...d, settings: { ...d.settings, name: next } }))
    setRenameOpen(false)
    toast.success('Workflow renamed')
  }

  // Name is required before any save. If missing, prompt the user to add one.
  const requireName = () => {
    if (workflowName) return true
    toast.error('Please name your workflow before saving.')
    openRename()
    return false
  }

  const buildPayload = (allowDuplicate) => ({
    name: workflowName || 'Untitled workflow',
    description: data.settings.description,
    category: data.settings.category,
    linkedFormId: data.settings.linkedFormId || undefined,
    access: {
      whoCanSubmit: data.settings.whoCanSubmit,
      allowedInitiators:
        data.settings.whoCanSubmit === 'Specific people'
          ? data.settings.allowedInitiators || []
          : [],
      visibility: data.settings.visibility,
      departments:
        data.settings.visibility !== 'departments'
          ? []
          : (data.settings.visibleDepartments || []).length >= WORKFLOW_CATEGORIES.length
            ? []
            : data.settings.visibleDepartments,
      visibleTo:
        data.settings.visibility === 'people' ? data.settings.visibleTo || [] : [],
    },
    triggerOn: data.settings.triggerOn,
    preventDuplicates: data.settings.preventDuplicates === true,
    notifyOnSlaBreach: data.settings.notifyOnSlaBreach,
    advanced: {
      allowCancel: data.settings.advanced.allowCancel === true,
      autoPdf: data.settings.advanced.autoPdf === true,
    },
    allowDuplicate: allowDuplicate === true,
    nodes: serializeNodes(data.nodes, data.connections),
    edges: serializeEdges(data.connections),
  })

  // Unified save. `publish` also flips the workflow live; `allowDuplicate`
  // bypasses the same-name guard after the user confirms.
  const persist = async ({ publish, allowDuplicate = false }) => {
    setPublishError('')
    // Catches anyone who reached the builder directly by URL while the
    // workspace is already at its plan's workflow allowance.
    if (!isEditMode && quota.atLimit) {
      setPublishError(quota.blockedMessage)
      toast.error(quota.blockedMessage)
      return
    }
    if (!requireName()) return
    if (publish) {
      const issues = graphIssues(data.nodes, data.connections)
      if (issues.length) {
        const msg = `Can't publish yet — ${issues[0]}${issues.length > 1 ? ` (+${issues.length - 1} more)` : ''}`
        setPublishError(msg)
        toast.error(msg)
        return
      }
    }

    publish ? setPublishing(true) : setSavingDraft(true)
    try {
      const payload = buildPayload(allowDuplicate)
      let wf
      if (isEditMode) {
        wf = await workflowsStore.update(editId, payload)
        if (publish && wf.status !== 'Active') await workflowsStore.publish(wf.id)
      } else {
        wf = await workflowsStore.add(payload)
        if (publish) await workflowsStore.publish(wf.id)
      }
      setDirty(false)
      if (publish) {
        toast.success(`"${wf.name}" published`)
        leave()
      } else {
        toast.success(isEditMode ? 'Changes saved' : 'Draft saved')
        // Switch a freshly created draft into edit mode so subsequent saves
        // update it instead of creating duplicates.
        if (!isEditMode) navigate(`/workflows/${wf.id}/edit`, { replace: true })
      }
    } catch (err) {
      if (err.code === 'DUPLICATE_NAME') {
        setDupPrompt({ publish })
      } else {
        setPublishError(err.message || 'Failed to save workflow')
        toast.error(err.message || 'Failed to save workflow')
      }
    } finally {
      setPublishing(false)
      setSavingDraft(false)
    }
  }

  const saveDraft = () => persist({ publish: false })
  const handlePublish = () => persist({ publish: true })
  const confirmDuplicate = () => {
    const publish = !!dupPrompt?.publish
    setDupPrompt(null)
    persist({ publish, allowDuplicate: true })
  }

  if (loadError) {
    return (
      <AppShell title="Edit workflow" back={{ to: '/workflows', label: 'Back to workflows' }}>
        <Card className="max-w-md mx-auto mt-10 p-8 text-center animate-scale-in">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mb-4">
            <IconAlert className="w-6 h-6" />
          </div>
          <p className="font-semibold text-gray-900 mb-1">Could not load workflow</p>
          <p className="text-sm text-gray-500 mb-5">{loadError}</p>
          <Button variant="secondary" icon={IconChevronLeft} onClick={() => navigate('/workflows')}>
            Back to workflows
          </Button>
        </Card>
      </AppShell>
    )
  }

  const nameActions = (
    <>
      <Button variant="secondary" size="sm" icon={IconEdit} onClick={openRename}>
        Rename
      </Button>
      {step === 2 && !fullscreen && (
        <Button variant="secondary" size="sm" icon={IconExternal} onClick={() => setFullscreen(true)}>
          Fullscreen
        </Button>
      )}
      <Badge tone="brand" dot>Step {step} of {STEPS.length}</Badge>
      {dirty && <Badge tone="amber">Unsaved</Badge>}
    </>
  )

  const draftLabel = isEditMode ? 'Save changes' : 'Save as draft'

  return (
    <AppShell
      title={workflowName || 'Untitled workflow'}
      subtitle={
        isEditMode
          ? 'Editing workflow — rename, restructure and save your changes.'
          : 'Design an approval flow in four quick steps.'
      }
      back={{ to: '/workflows', label: 'Back to workflows' }}
      actions={nameActions}
      mainClass="flex-1 flex flex-col min-h-0 p-4 sm:p-6 overflow-y-auto"
    >
      {!isEditMode && quota.atLimit && <QuotaNotice quota={quota} className="mb-3 shrink-0" />}

      <StepIndicator current={step} />

      <div className={`flex-1 ${step === 2 && !fullscreen ? 'min-h-0 flex flex-col py-4' : 'py-6'}`}>
        {step === 1 && !isEditMode && <Step1Template selected={data.template} onSelect={applyTemplate} />}
        {step === 2 && !fullscreen && (
          <div
            className="flex-1 min-h-0 animate-fade-in"
            onDoubleClick={(e) => {
              // Enter fullscreen on canvas double-click, but ignore double-clicks
              // on form controls (e.g. selecting text in the config panel).
              if (e.target.closest('input, textarea, select, button, [contenteditable]')) return
              setFullscreen(true)
            }}
            title="Double-click the canvas to open fullscreen"
          >
            <Step2Builder data={data} setData={updateData} fullHeight />
          </div>
        )}
        {step === 3 && <Step3Settings data={data} setData={updateData} forms={forms} />}
        {step === 4 && (
          <>
            <Step4Review data={data} forms={forms} />
            {publishError && (
              <div className="max-w-3xl mx-auto mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2 animate-fade-in">
                <IconAlert className="w-4 h-4 shrink-0" />
                {publishError}
              </div>
            )}
          </>
        )}
      </div>

      <div className="sticky bottom-0 z-10 mt-auto -mx-4 sm:-mx-6 px-4 sm:px-6 pt-3">
        <footer className="bg-white/95 backdrop-blur border border-gray-200/80 rounded-2xl shadow-pop px-4 sm:px-5 py-3 mb-1 flex items-center justify-between gap-3">
          <p className="text-sm text-gray-500 hidden sm:block">
            <span className="font-semibold text-gray-700">Step {step}</span> of {STEPS.length} · {STEPS[step - 1]?.label}
          </p>
          <div className="flex items-center gap-2 ml-auto">
            {step > 1 && (
              <Button variant="secondary" icon={IconChevronLeft} onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            <Button variant="ghost" icon={IconClose} onClick={handleCancel}>
              Cancel
            </Button>
            <Button variant="secondary" icon={IconCheck} loading={savingDraft} onClick={saveDraft}>
              {draftLabel}
            </Button>
            {step < 4 ? (
              <Button variant="primary" onClick={() => setStep((s) => s + 1)}>
                Continue
                <IconChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={IconCheck}
                loading={publishing}
                onClick={handlePublish}
              >
                {publishing ? 'Saving…' : isEditMode ? 'Save & publish' : 'Publish workflow'}
              </Button>
            )}
          </div>
        </footer>
      </div>

      {/* Fullscreen builder overlay */}
      {fullscreen && (
        <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col p-3 sm:p-4 animate-fade-in">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{workflowName || 'Untitled workflow'}</p>
              <p className="text-xs text-gray-500">Fullscreen builder · press Esc to exit</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" icon={IconEdit} onClick={openRename}>Rename</Button>
              <Button variant="secondary" size="sm" icon={IconCheck} loading={savingDraft} onClick={saveDraft}>
                {draftLabel}
              </Button>
              <Button variant="ghost" size="sm" icon={IconClose} onClick={() => setFullscreen(false)}>
                Exit fullscreen
              </Button>
            </div>
          </div>
          <div className="flex-1 min-h-0">
            <Step2Builder data={data} setData={updateData} fullHeight />
          </div>
        </div>
      )}

      {/* Rename modal */}
      <Modal
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename workflow"
        subtitle="Give this workflow a clear, recognisable name."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={IconCheck} onClick={commitRename}>Save name</Button>
          </>
        }
      >
        <Field label="Workflow name" required>
          <Input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') commitRename() }}
            placeholder="e.g. Employee Leave Approval"
          />
        </Field>
      </Modal>

      {/* Cancel / leave confirmation */}
      <ConfirmModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => { setCancelOpen(false); setDirty(false); leave() }}
        title="Discard unsaved changes?"
        message="You have unsaved changes. Leaving now will lose them. You can save as draft instead to keep your work."
        confirmLabel="Leave without saving"
        danger
      />

      {/* Duplicate-name confirmation */}
      <ConfirmModal
        open={!!dupPrompt}
        onClose={() => setDupPrompt(null)}
        onConfirm={confirmDuplicate}
        title="Duplicate workflow name"
        message={`You already have a workflow named "${workflowName}". Save anyway with the same name?`}
        confirmLabel="Save anyway"
      />
    </AppShell>
  )
}

// Frontend uses 'notify' but the backend Workflow.node enum spells it
// 'notification'. Mongoose silently rejects the doc without this map.
const NODE_TYPE_TO_API = {
  start: 'start',
  approval: 'approval',
  submit: 'submit',
  review: 'review',
  condition: 'condition',
  notify: 'notification',
  timer: 'timer',
  end: 'end'
}

const SLA_UNIT_TO_HOURS = { Minutes: 1 / 60, Hours: 1, Days: 24 }

const toHours = (value, unit) => {
  const v = Number(value)
  if (!Number.isFinite(v) || v <= 0) return 48
  return Math.max(1, Math.round(v * (SLA_UNIT_TO_HOURS[unit] ?? 1)))
}

// Structural checks run before publishing. These catch the broken graphs that
// otherwise fail silently at runtime (e.g. a Decision node whose branches are
// not connected, an approval with no next step, or an orphaned node).
function graphIssues(nodes, connections) {
  const issues = []
  const conns = connections || []
  const label = (n) => n.title || n.id
  const outFrom = (id) => conns.filter((c) => c.from === id)

  for (const n of nodes) {
    if (n.type === 'condition') {
      const hasApprove = conns.some((c) => c.from === n.id && c.branch === 'approve')
      const hasReject = conns.some((c) => c.from === n.id && c.branch === 'reject')
      if (!hasApprove || !hasReject) {
        const missing = [!hasApprove && 'Approved', !hasReject && 'Rejected']
          .filter(Boolean)
          .join(' and ')
        issues.push(`Decision "${label(n)}" is missing its ${missing} branch — drag a connection from it to the next step.`)
      }
    }
    if (n.type === 'review') {
      const hasForward = conns.some((c) => c.from === n.id && c.branch === 'approve')
      const hasChanges = conns.some((c) => c.from === n.id && c.branch === 'reject')
      if (!hasForward || !hasChanges) {
        const missing = [!hasForward && 'No-changes / forward', !hasChanges && 'Changes-required']
          .filter(Boolean)
          .join(' and ')
        issues.push(`Review "${label(n)}" is missing its ${missing} branch — drag a connection from it to the next step.`)
      }
    }
    if ((n.type === 'approval' || n.type === 'submit' || n.type === 'notify' || n.type === 'timer') && outFrom(n.id).length === 0) {
      issues.push(`"${label(n)}" has no next step — connect it to the following node (e.g. the next approval or End).`)
    }
  }

  // Reachability from the Start node.
  const start = nodes.find((n) => n.type === 'start')
  if (start) {
    const seen = new Set([start.id])
    const stack = [start.id]
    while (stack.length) {
      const id = stack.pop()
      for (const c of conns.filter((c) => c.from === id)) {
        if (!seen.has(c.to)) {
          seen.add(c.to)
          stack.push(c.to)
        }
      }
    }
    for (const n of nodes) {
      if (n.type === 'start') continue
      if (!seen.has(n.id)) {
        issues.push(`"${label(n)}" is not reachable from Start — nothing connects into it.`)
      }
    }
  }

  return issues
}

// Builds the chip preview as a MAIN path (Start → … → End, following the
// approved/plain edges) plus one sub-line per Decision's rejected branch
// (Decision → … → merge node, usually End). A single straight line can't show a
// branch that splits and re-merges, so the rejected path is rendered beneath the
// main flow. `orphans` surfaces any node reachable by neither, so nothing hides.
function buildPreviewPaths(nodes, connections) {
  const list = nodes || []
  const byId = new Map(list.map((n) => [n.id, n]))
  const start = list.find((n) => n.type === 'start') || list[0]
  if (!start) return { main: list, branches: [], orphans: [] }

  const outBy = new Map()
  for (const c of connections || []) {
    if (!outBy.has(c.from)) outBy.set(c.from, [])
    outBy.get(c.from).push(c)
  }
  // Primary edge = the approved branch, else a plain edge, else whatever exists.
  const primary = (id) => {
    const e = outBy.get(id) || []
    return (
      e.find((c) => c.branch === 'approve') ||
      e.find((c) => !c.branch && !c.dashed) ||
      e[0]
    )
  }

  // Main line: walk primary edges from Start until End / a repeat / a dead end.
  const main = []
  const onMain = new Set()
  let cur = start.id
  while (cur && byId.has(cur) && !onMain.has(cur)) {
    onMain.add(cur)
    main.push(byId.get(cur))
    cur = primary(cur)?.to
  }

  // One sub-line per Decision reject/false branch: Decision → … → (merge node).
  const branches = []
  for (const node of main) {
    if (node.type !== 'condition' && node.type !== 'review') continue
    const rej = (outBy.get(node.id) || []).find((c) => c.branch === 'reject' || c.dashed)
    if (!rej) continue
    const line = [node] // include the Decision for context
    const seen = new Set([node.id])
    let id = rej.to
    while (id && byId.has(id) && !seen.has(id)) {
      seen.add(id)
      line.push(byId.get(id))
      if (onMain.has(id)) break // merged back into the main path (e.g. End)
      id = primary(id)?.to
    }
    if (line.length > 1) branches.push(line)
  }

  // Anything shown in neither the main line nor a branch (truly disconnected).
  const shown = new Set(onMain)
  for (const b of branches) for (const n of b) shown.add(n.id)
  const orphans = list.filter((n) => !shown.has(n.id))

  return { main, branches, orphans }
}

function serializeNodes(nodes, connections) {
  // Build a map for nextNode. For most nodes this is just the first outgoing
  // edge. For Decision (condition) nodes we deliberately skip — branching is
  // expressed via truePath / falsePath in config, not via a single nextNode.
  const firstNext = new Map()
  for (const c of connections || []) {
    if (c.branch) continue
    if (!firstNext.has(c.from)) firstNext.set(c.from, c.to)
  }

  // Index Decision branch targets so we can compose config.truePath / falsePath.
  const approveTargetByFrom = new Map()
  const rejectTargetByFrom = new Map()
  for (const c of connections || []) {
    if (c.branch === 'approve' && !approveTargetByFrom.has(c.from)) {
      approveTargetByFrom.set(c.from, c.to)
    }
    if (c.branch === 'reject' && !rejectTargetByFrom.has(c.from)) {
      rejectTargetByFrom.set(c.from, c.to)
    }
  }

  return nodes.map((n) => {
    const config = {}
    if (n.type === 'approval') {
      // Prefer a specific assigned user; fall back to a semantic role token.
      // Backward compat: older nodes might still carry a free-form `approver`
      // string (e.g. "Direct manager") from the previous demo UI.
      if (n.approverId) {
        config.approverId = n.approverId
      } else if (n.approverRole) {
        config.approverRole = n.approverRole
      } else if (n.approver) {
        config.approverRole = n.approver
      }
      config.slaHours = toHours(n.slaValue, n.slaUnit)
      config.approvalType = n.sequential ? 'sequential' : 'parallel'
      config.requireSignature = n.requireSignature === true
    }
    if (n.type === 'submit') {
      // Submit node: the assignee fills an inline form + comment to advance.
      // Reuses the approver fields to resolve who the submission task goes to.
      if (n.approverId) {
        config.approverId = n.approverId
      } else if (n.approverRole) {
        config.approverRole = n.approverRole
      } else if (n.approver) {
        config.approverRole = n.approver
      }
      config.instructions = n.instructions || ''
      config.formFields = Array.isArray(n.formFields) ? n.formFields : []
      config.slaHours = toHours(n.slaValue, n.slaUnit)
    }
    if (n.type === 'review') {
      // Review (viewer) node: assigns a reviewer (reuses the approver fields) and
      // branches like a Decision. Forward (no changes) = 'approve' edge, Changes
      // required = 'reject' edge. Engine reads config.forwardPath / changesPath.
      if (n.approverId) {
        config.approverId = n.approverId
      } else if (n.approverRole) {
        config.approverRole = n.approverRole
      } else if (n.approver) {
        config.approverRole = n.approver
      }
      config.instructions = n.instructions || ''
      config.slaHours = toHours(n.slaValue, n.slaUnit)
      const forwardPath = approveTargetByFrom.get(n.id)
      const changesPath = rejectTargetByFrom.get(n.id)
      if (forwardPath) config.forwardPath = forwardPath
      if (changesPath) config.changesPath = changesPath
    }
    if (n.type === 'condition') {
      // Decision nodes branch on whether the immediately preceding approval
      // was approved or rejected. The engine's `advanceWorkflow` caches that
      // outcome as `variables.lastApprovalOutcome`.
      config.conditionField = 'lastApprovalOutcome'
      config.conditionOperator = 'eq'
      config.conditionValue = 'approved'
      const truePath = approveTargetByFrom.get(n.id)
      const falsePath = rejectTargetByFrom.get(n.id)
      if (truePath) config.truePath = truePath
      if (falsePath) config.falsePath = falsePath
    }
    if (n.type === 'timer') {
      config.slaHours = toHours(n.waitValue, n.waitUnit)
    }
    if (n.type === 'end') {
      config.generatePdf = n.generatePdf === true
    }
    // Persist a manually-resized box so it reopens at the same size.
    if (n.width) config.width = n.width
    if (n.height) config.height = n.height
    return {
      id: n.id,
      type: NODE_TYPE_TO_API[n.type] || n.type,
      label: n.title,
      position: { x: n.x, y: n.y },
      config,
      nextNode: firstNext.get(n.id)
    }
  })
}

function serializeEdges(connections) {
  return (connections || []).map((c, i) => {
    let label = ''
    if (c.branch === 'approve') label = 'approved'
    else if (c.branch === 'reject') label = 'rejected'
    else if (c.dashed) label = 'reject'
    return {
      id: `e${i}`,
      source: c.from,
      target: c.to,
      label
    }
  })
}

// Reverse of NODE_TYPE_TO_API — map backend type back to UI type.
const API_NODE_TYPE_TO_UI = {
  start: 'start',
  approval: 'approval',
  submit: 'submit',
  review: 'review',
  condition: 'condition',
  notification: 'notify',
  timer: 'timer',
  end: 'end',
  document: 'end',
}

const SLA_HOURS_TO_DISPLAY = (hours) => {
  if (!hours) return { slaValue: 48, slaUnit: 'Hours' }
  if (hours < 1) return { slaValue: Math.round(hours * 60), slaUnit: 'Minutes' }
  if (hours % 24 === 0 && hours >= 24) return { slaValue: hours / 24, slaUnit: 'Days' }
  return { slaValue: hours, slaUnit: 'Hours' }
}

function deserializeNodes(apiNodes) {
  return (apiNodes || []).map((n) => {
    const uiType = API_NODE_TYPE_TO_UI[n.type] || n.type
    const base = {
      id: n.id,
      type: uiType,
      title: n.label || n.id,
      subtitle: '',
      x: n.position?.x ?? 300,
      y: n.position?.y ?? 40,
    }
    const cfg = n.config || {}
    if (cfg.width) base.width = cfg.width
    if (cfg.height) base.height = cfg.height
    if (uiType === 'approval') {
      const { slaValue, slaUnit } = SLA_HOURS_TO_DISPLAY(cfg.slaHours)
      Object.assign(base, {
        approverRole: cfg.approverRole || '',
        approverId: cfg.approverId || null,
        slaValue,
        slaUnit,
        sequential: cfg.approvalType !== 'parallel',
        requireSignature: cfg.requireSignature === true,
      })
    }
    if (uiType === 'submit') {
      const { slaValue, slaUnit } = SLA_HOURS_TO_DISPLAY(cfg.slaHours)
      Object.assign(base, {
        approverRole: cfg.approverRole || '',
        approverId: cfg.approverId || null,
        instructions: cfg.instructions || '',
        formFields: Array.isArray(cfg.formFields)
          ? cfg.formFields.map((f) => ({
              id: f.id,
              type: f.type,
              label: f.label,
              required: !!f.required,
              placeholder: f.placeholder || '',
              options: Array.isArray(f.options) ? f.options : [],
            }))
          : [],
        slaValue,
        slaUnit,
      })
    }
    if (uiType === 'review') {
      const { slaValue, slaUnit } = SLA_HOURS_TO_DISPLAY(cfg.slaHours)
      Object.assign(base, {
        approverRole: cfg.approverRole || '',
        approverId: cfg.approverId || null,
        instructions: cfg.instructions || '',
        slaValue,
        slaUnit,
      })
    }
    if (uiType === 'timer') {
      const { slaValue, slaUnit } = SLA_HOURS_TO_DISPLAY(cfg.slaHours)
      Object.assign(base, { waitValue: slaValue, waitUnit: slaUnit })
    }
    if (uiType === 'end') {
      base.generatePdf = cfg.generatePdf === true
    }
    return base
  })
}

function deserializeEdges(apiEdges) {
  return (apiEdges || []).map((e) => {
    const conn = { from: e.source, to: e.target }
    if (e.label === 'approved') conn.branch = 'approve'
    else if (e.label === 'rejected') conn.branch = 'reject'
    else if (e.label === 'reject') conn.dashed = true
    return conn
  })
}

export default NewWorkflow
