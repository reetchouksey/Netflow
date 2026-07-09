// M3 - Phase 2 - TaskDetail.jsx - Live task + approve/reject/request-changes

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { tasksStore, useTask } from '../lib/tasksStore'
import { useUser } from '../utils/auth'
import { toAbsoluteUrl } from '../utils/api'
import { SignaturePad, SignatureMark, FieldRow, validateFields, FieldValueView } from '../components/FormFields'
import { Button, Card, CardHeader, Badge, Textarea, EmptyState, Skeleton } from '../components/ui'
import { IconCheck, IconClose, IconClock, IconAlert, IconEdit, IconTasks } from '../components/icons'

const APPROVER_ROLES = new Set(['Admin', 'CEO', 'Manager', 'HR', 'VP'])

const statusPill = (status) => {
  switch (status) {
    case 'Approved':  return { label: 'Approved',  tone: 'green' }
    case 'Rejected':  return { label: 'Rejected',  tone: 'red' }
    case 'Escalated': return { label: 'Escalated', tone: 'amber' }
    default:          return { label: 'Awaiting approval', tone: 'blue' }
  }
}

// The submission/request status reflects the WHOLE approval chain, not the
// single stage being viewed. A request is only "Approved" once EVERY required
// stage is approved; while any stage is still pending/escalated it's awaiting
// approval, and any rejection makes the whole request "Rejected".
const requestStatus = (task) => {
  const chain = task.approvalChain || []
  const summary = task.approvalSummary

  // Any rejection (in the chain or on this task) rejects the whole request.
  if (task.status === 'Rejected' || chain.some((s) => s.status === 'rejected')) return 'Rejected'

  // Prefer the "X of Y approved" summary — the most reliable completeness signal
  // ("1 of 2 approved" must read as awaiting, not approved).
  if (summary && Number(summary.required) > 0) {
    return Number(summary.approved) >= Number(summary.required) ? 'Approved' : 'Pending'
  }

  // Fallbacks when no summary is attached.
  if (chain.length > 0) return chain.every((s) => s.status === 'approved') ? 'Approved' : 'Pending'
  return task.status
}

// Initials for a history actor, extracted from the entry label ("Approved by
// Jane Doe" → "JD"). Falls back to the first letters of the label itself.
const actorInitials = (label) => {
  const m = /\bby\s+([^—:,(]+)/i.exec(label || '')
  const name = (m ? m[1] : label || '').trim()
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '•'
  return parts.slice(0, 2).map((w) => w[0]).join('').toUpperCase()
}

// Small chip linking to an uploaded file.
function FileChip({ href, name, meta }) {
  return (
    <a
      href={toAbsoluteUrl(href)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 max-w-full pl-2.5 pr-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50/80 text-sm text-gray-700 hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-indigo-700 transition group"
    >
      <span className="w-7 h-7 rounded-lg bg-white border border-gray-200 group-hover:border-indigo-200 flex items-center justify-center shrink-0 text-gray-400 group-hover:text-indigo-500 transition">
        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium truncate">{name || 'Attachment'}</span>
        {meta && <span className="block text-[10px] text-gray-400 truncate">{meta}</span>}
      </span>
    </a>
  )
}

// Read-only render of a submitted grid/table value (columns + rows).
function GridValueTable({ grid }) {
  const cols = grid?.columns || []
  const rows = Array.isArray(grid?.rows) ? grid.rows : []
  if (cols.length === 0) return <span className="text-gray-400">—</span>
  return (
    <div className="overflow-x-auto border border-gray-200 rounded-xl">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50/80">
            {cols.map((c) => (
              <th key={c.id} className="px-3 py-2 text-left text-xs font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={cols.length} className="px-3 py-2.5 text-center text-xs text-gray-400">No rows</td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c.id} className="px-3 py-2 border-b border-gray-100 last:border-b-0 text-gray-700 align-top">
                    {r?.[c.id] === undefined || r?.[c.id] === '' ? '—' : String(r[c.id])}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function SubmissionDetails({ task }) {
  const pill = statusPill(requestStatus(task))
  return (
    <Card className="animate-fade-in">
      <CardHeader
        title="Request details"
        subtitle="Values submitted with this request"
        actions={<Badge tone={pill.tone} dot>{pill.label}</Badge>}
        className="border-b border-gray-100"
      />
      <div className="px-5 py-2">
        {task.submission.length === 0 ? (
          <p className="text-sm text-gray-400 py-3">No form data attached.</p>
        ) : (
          <dl className="divide-y divide-gray-100">
            {task.submission.map((row, i) => (
              <div key={`${row.label}-${i}`} className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 py-3">
                <dt className="text-xs font-medium text-gray-500 uppercase tracking-wide sm:normal-case sm:text-sm sm:font-normal sm:tracking-normal pt-0.5">{row.label}</dt>
                <dd className="sm:col-span-2 text-sm text-gray-900 font-medium break-words">
                  {row.grid ? (
                    <GridValueTable grid={row.grid} />
                  ) : row.href ? (
                    <FileChip href={row.href} name={row.value || 'Download'} />
                  ) : (
                    row.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Card>
  )
}

function ApprovalActions({ task, onAction, commentRef, busy, error }) {
  const [comment, setComment] = useState('')
  const [signature, setSignature] = useState(null)
  const [localErr, setLocalErr] = useState('')
  const isResolved = task.status !== 'Pending'
  const needsSig = !!task.requireSignature

  const submit = (action) => {
    if (needsSig && !signature) {
      setLocalErr('Please add your e-signature before continuing.')
      return
    }
    setLocalErr('')
    onAction(action, comment, signature)
    setComment('')
  }

  const blocked = isResolved || !!busy || (needsSig && !signature)

  return (
    <Card className="mt-5 overflow-hidden">
      <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500" />
      <CardHeader
        title="Your decision"
        subtitle="Approve, reject or send this request back for changes"
      />
      <div className="px-5 pb-5">
        <Textarea
          ref={commentRef}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional comment…"
          rows={2}
          disabled={isResolved || !!busy}
          className="resize-none"
        />

        {needsSig && (
          <div className="mt-4">
            <SignaturePad
              onChange={setSignature}
              disabled={isResolved || !!busy}
              label={<>E-signature <span className="text-red-500">*</span></>}
            />
          </div>
        )}

        {(error || localErr) && (
          <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            <IconAlert className="w-3.5 h-3.5 mt-px shrink-0" />
            {error || localErr}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-100">
          <Button
            variant="success"
            icon={IconCheck}
            disabled={blocked}
            loading={busy === 'approve'}
            onClick={() => submit('approve')}
          >
            {busy === 'approve' ? 'Approving…' : 'Approve'}
          </Button>
          <Button
            variant="danger"
            icon={IconClose}
            disabled={blocked}
            loading={busy === 'reject'}
            onClick={() => submit('reject')}
          >
            {busy === 'reject' ? 'Rejecting…' : 'Reject'}
          </Button>
          <Button
            variant="secondary"
            icon={IconEdit}
            disabled={blocked}
            loading={busy === 'changes'}
            onClick={() => submit('changes')}
          >
            {busy === 'changes' ? 'Sending…' : 'Request changes'}
          </Button>
        </div>

        {needsSig && !signature && !isResolved && (
          <p className="mt-3 text-[11px] text-gray-400">
            This step requires your e-signature before you can act.
          </p>
        )}

        {isResolved && (
          <p className="mt-4 text-xs text-gray-400">
            This task is {task.status.toLowerCase()} — no further action needed.
          </p>
        )}
      </div>
    </Card>
  )
}

// Submit-node action panel: the assignee fills the inline form the designer
// defined (if any) + an optional comment, then submits to advance the workflow.
function SubmitActions({ task, onSubmitted }) {
  const fields = Array.isArray(task.formFields) ? task.formFields : []
  const [values, setValues] = useState({})
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isResolved = task.status !== 'Pending'

  const setField = (id, v) => {
    setValues((prev) => ({ ...prev, [id]: v }))
    setErrors((prev) => (prev[id] ? { ...prev, [id]: undefined } : prev))
  }

  const doSubmit = async () => {
    setError('')
    const errs = validateFields(fields, values)
    if (Object.keys(errs).length) {
      setErrors(errs)
      setError('Please complete the required fields.')
      return
    }
    setBusy(true)
    try {
      await tasksStore.submit(task.id, { comment, formData: values })
      onSubmitted?.()
    } catch (err) {
      setError(err.message || 'Submit failed')
      setBusy(false)
    }
  }

  return (
    <Card className="mt-5 overflow-hidden">
      <div className="h-1 bg-gradient-to-r from-teal-400 via-emerald-500 to-teal-500" />
      <CardHeader
        title="Submit this step"
        subtitle={
          task.instructions
            ? task.instructions
            : fields.length
            ? 'Fill out the form below and submit to advance the workflow.'
            : 'Add an optional comment and submit to advance the workflow.'
        }
      />
      <div className="px-5 pb-5">
        {fields.length > 0 && (
          <div className="space-y-4 mb-5 pb-5 border-b border-gray-100">
            {fields.map((f) => (
              <FieldRow
                key={f.id}
                field={f}
                value={values[f.id]}
                error={errors[f.id]}
                richSignature
                disabled={isResolved || busy}
                onChange={(v) => setField(f.id, v)}
              />
            ))}
          </div>
        )}

        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Comment</label>
        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional comment…"
          rows={2}
          disabled={isResolved || busy}
          className="resize-none"
        />

        {error && (
          <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            <IconAlert className="w-3.5 h-3.5 mt-px shrink-0" />
            {error}
          </div>
        )}

        <Button
          variant="primary"
          size="lg"
          icon={IconCheck}
          disabled={isResolved || busy}
          loading={busy}
          onClick={doSubmit}
          className="mt-4 w-full"
        >
          {busy ? 'Submitting…' : 'Submit'}
        </Button>

        {isResolved && (
          <p className="mt-4 text-xs text-gray-400">
            This step has been submitted — no further action needed.
          </p>
        )}
      </div>
    </Card>
  )
}

// Review-node tasks: the reviewer reads the submission + prior documents above,
// then forwards (no changes) or sends it back for changes. Deliberately not an
// approve/reject — it's a review checkpoint that routes the workflow.
function ReviewActions({ task, onReviewed }) {
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const isResolved = task.status !== 'Pending'

  const submit = async (outcome) => {
    setError('')
    if (outcome === 'changes' && !comment.trim()) {
      setError('Please describe what changes are needed before sending it back.')
      return
    }
    setBusy(outcome)
    try {
      await tasksStore.review(task.id, outcome, comment)
      onReviewed?.()
    } catch (err) {
      setError(err.message || 'Action failed')
      setBusy(null)
    }
  }

  return (
    <Card className="mt-5 overflow-hidden">
      <div className="h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />
      <CardHeader
        title="Review"
        subtitle={
          task.instructions
            ? task.instructions
            : 'Review the submission and documents above, then forward it or send it back for changes. This is a review checkpoint — not an approval.'
        }
      />
      <div className="px-5 pb-5">
        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Comment (required when requesting changes)…"
          rows={2}
          disabled={isResolved || !!busy}
          className="resize-none"
        />

        {error && (
          <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            <IconAlert className="w-3.5 h-3.5 mt-px shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            variant="success"
            icon={IconCheck}
            disabled={isResolved || !!busy}
            loading={busy === 'forward'}
            onClick={() => submit('forward')}
          >
            {busy === 'forward' ? 'Forwarding…' : 'No changes — forward'}
          </Button>
          <Button
            variant="secondary"
            icon={IconEdit}
            disabled={isResolved || !!busy}
            loading={busy === 'changes'}
            onClick={() => submit('changes')}
            className="text-amber-700 hover:bg-amber-50 hover:border-amber-200"
          >
            {busy === 'changes' ? 'Sending back…' : 'Changes required'}
          </Button>
        </div>

        {isResolved && (
          <p className="mt-4 text-xs text-gray-400">
            This review is complete — no further action needed.
          </p>
        )}
      </div>
    </Card>
  )
}

// Read-only list of files attached to a submit task (visible to everyone once
// the assignee has submitted).
function SubmittedFiles({ task }) {
  if (!task.attachments || task.attachments.length === 0) return null
  return (
    <Card className="mt-5">
      <CardHeader title="Submitted files" subtitle={`${task.attachments.length} attachment${task.attachments.length === 1 ? '' : 's'}`} />
      <div className="px-5 pb-5 flex flex-wrap gap-2">
        {task.attachments.map((a, i) => (
          <FileChip key={`${a.url}-${i}`} href={a.url} name={a.name || 'Attachment'} />
        ))}
      </div>
    </Card>
  )
}

// Read-only list of documents uploaded at EARLIER workflow steps (e.g. a submit
// node's costing doc). Lets the current assignee/approver review everything that
// came before — not just their own step's files.
function PriorDocuments({ task }) {
  if (!task.priorDocuments || task.priorDocuments.length === 0) return null
  return (
    <Card className="mt-5">
      <CardHeader title="Documents from previous steps" subtitle="Files uploaded earlier in this workflow" />
      <div className="px-5 pb-5 flex flex-wrap gap-2">
        {task.priorDocuments.map((d, i) => (
          <FileChip key={`${d.url}-${i}`} href={d.url} name={d.name || 'Attachment'} meta={d.step} />
        ))}
      </div>
    </Card>
  )
}

// Read-only label→value grid for a submitted form. File fields are skipped here
// because they already render as attachments / "Documents from previous steps".
function SubmittedFormFields({ fields, data }) {
  const list = (fields || []).filter((f) => f.type !== 'file')
  if (!list.length) return null
  return (
    <dl className="divide-y divide-gray-100">
      {list.map((f) => (
        <div key={f.id} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3">
          <dt className="text-sm text-gray-500 pt-0.5">{f.label}</dt>
          <dd className="sm:col-span-2 text-sm text-gray-900">
            <FieldValueView field={f} value={data?.[f.id]} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

// The current Submit task's own form, shown read-only once it's been submitted.
function SubmittedForm({ task }) {
  if (task.actionType !== 'submit' || task.status === 'Pending') return null
  const fields = Array.isArray(task.formFields) ? task.formFields : []
  if (!fields.some((f) => f.type !== 'file')) return null
  return (
    <Card className="mt-5">
      <CardHeader title="Submitted form" subtitle="Read-only copy of what was submitted at this step" />
      <div className="px-5 pb-4">
        <SubmittedFormFields fields={fields} data={task.formData} />
      </div>
    </Card>
  )
}

// Structured form values submitted at EARLIER submit-node steps, so the current
// reviewer/approver can read them (name, account no., e-signature, …).
function PriorForms({ task }) {
  const forms = Array.isArray(task.priorForms)
    ? task.priorForms.filter((f) => (f.fields || []).some((x) => x.type !== 'file'))
    : []
  if (!forms.length) return null
  return (
    <Card className="mt-5">
      <CardHeader title="Form data from previous steps" subtitle="Values captured earlier in this workflow" />
      <div className="px-5 pb-5 space-y-5">
        {forms.map((f, i) => (
          <div key={`${f.nodeId}-${i}`}>
            {f.step && (
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{f.step}</p>
            )}
            <SubmittedFormFields fields={f.fields} data={f.data} />
          </div>
        ))}
      </div>
    </Card>
  )
}

const STAGE_META = {
  approved:  { circle: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30', line: 'bg-emerald-200', tone: 'green', label: 'Approved',  icon: IconCheck },
  rejected:  { circle: 'bg-red-500 text-white shadow-sm shadow-red-500/30',         line: 'bg-red-200',    tone: 'red',   label: 'Rejected',  icon: IconClose },
  escalated: { circle: 'bg-orange-500 text-white shadow-sm shadow-orange-500/30',   line: 'bg-orange-200', tone: 'amber', label: 'Escalated', icon: IconAlert },
  pending:   { circle: 'bg-amber-400 text-white shadow-sm shadow-amber-400/40',     line: 'bg-gray-200',   tone: 'amber', label: 'Awaiting approval', icon: IconClock },
  upcoming:  { circle: 'bg-white text-gray-300 border-2 border-gray-200',           line: 'bg-gray-200',   tone: 'gray',  label: 'Not started', icon: IconClock },
}

function ApprovalChain({ task }) {
  const chain = task.approvalChain || []
  const summary = task.approvalSummary
  if (chain.length === 0) return null

  const stageLine = (s) => {
    if (s.status === 'approved' || s.status === 'rejected' || s.status === 'escalated') {
      const verb = STAGE_META[s.status].label
      return `${verb} by ${s.decidedBy || s.assignee || '—'}`
    }
    if (s.status === 'pending') {
      return `Awaiting ${s.assignee || s.roleLabel || 'approver'}`
    }
    return s.roleLabel ? `${s.roleLabel} (auto-assigned)` : 'Waiting for the previous step'
  }

  return (
    <Card>
      <CardHeader
        title="Approval chain"
        actions={
          summary && (
            <Badge tone={Number(summary.approved) >= Number(summary.required) ? 'green' : 'gray'}>
              {summary.approved} of {summary.required} approved
            </Badge>
          )
        }
      />
      <ol className="px-5 pb-5">
        {chain.map((s, i) => {
          const meta = STAGE_META[s.status] || STAGE_META.upcoming
          const StageIcon = meta.icon
          const isLast = i === chain.length - 1
          return (
            <li key={s.nodeId} className="relative flex gap-3 pb-5 last:pb-0">
              {!isLast && (
                <span className={`absolute left-[13px] top-7 bottom-0 w-0.5 rounded-full ${meta.line}`} />
              )}
              <span
                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${meta.circle} ${
                  s.isCurrent ? 'ring-4 ring-indigo-100' : ''
                }`}
              >
                <StageIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
              </span>
              <div className="min-w-0 flex-1 pt-0.5 leading-tight">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-900">
                    {s.title}
                    {s.isCurrent && (
                      <span className="ml-2 align-middle inline-flex px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-600 text-[9px] font-bold uppercase tracking-wider">
                        Current
                      </span>
                    )}
                  </p>
                  <Badge tone={meta.tone} className="shrink-0">{meta.label}</Badge>
                </div>
                <p className="text-xs text-gray-500 mt-1">{stageLine(s)}</p>
                {s.decidedAt && (
                  <p className="text-[11px] text-gray-400 mt-0.5 inline-flex items-center gap-1">
                    <IconClock className="w-3 h-3" />
                    {s.decidedAt}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

function ApprovalHistory({ task }) {
  return (
    <Card>
      <CardHeader title="Activity" subtitle="Everything that happened on this request" />
      <div className="px-5 pb-5">
        {task.history.length === 0 ? (
          <p className="text-sm text-gray-400">No history yet.</p>
        ) : (
          <ul>
            {task.history.map((step, idx) => (
              <li key={idx} className="relative flex items-start gap-3 pb-4 last:pb-0">
                {idx !== task.history.length - 1 && (
                  <span className="absolute left-[15px] top-9 bottom-0 w-px bg-gray-200" />
                )}
                <span className="relative z-10 w-8 h-8 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 text-gray-600 flex items-center justify-center text-[10px] font-bold shrink-0 ring-2 ring-white">
                  {actorInitials(step.label)}
                  <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${step.dotColor}`} />
                </span>
                <div className="min-w-0 flex-1 leading-tight pt-1">
                  <p className="text-sm text-gray-800">{step.label}</p>
                  {step.signature && <SignatureMark signature={step.signature} className="mt-1.5" />}
                  <p className="text-[11px] text-gray-400 mt-1">{step.time}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function SlaStatus({ task }) {
  const { totalHours = 24, assignedHoursAgo = 0 } = task.sla || {}
  const remaining = totalHours - assignedHoursAgo
  const pct = Math.max(0, Math.min(100, (assignedHoursAgo / totalHours) * 100))
  const breached = remaining < 0 || task.slaBreached

  const remainingLabel = breached
    ? `${Math.abs(Math.round(remaining))} hours overdue`
    : `${Math.round(remaining)} hours remaining`

  const barColor = breached
    ? 'bg-gradient-to-r from-red-400 to-red-500'
    : pct >= 75
    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
    : 'bg-gradient-to-r from-emerald-400 to-emerald-500'

  return (
    <Card>
      <CardHeader
        title="SLA status"
        actions={breached ? <Badge tone="red" dot>Breached</Badge> : <Badge tone="green" dot>On track</Badge>}
      />
      <div className="px-5 pb-5">
        <p className={`text-sm font-semibold inline-flex items-center gap-1.5 ${breached ? 'text-red-600' : 'text-gray-900'}`}>
          <IconClock className={`w-4 h-4 ${breached ? 'text-red-500' : 'text-gray-400'}`} />
          {remainingLabel}
        </p>
        <div className="mt-3 h-2 rounded-full bg-gray-100 overflow-hidden">
          <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${Math.max(0, pct)}%` }} />
        </div>
        <p className="text-xs text-gray-400 mt-2.5">
          Assigned {assignedHoursAgo}h ago · {totalHours}h SLA
        </p>
      </div>
    </Card>
  )
}

function TaskDetailSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2 space-y-5">
        <Card className="p-5 space-y-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-2/3" />
        </Card>
        <Card className="p-5 space-y-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-16 w-full" />
          <div className="grid grid-cols-3 gap-3">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        </Card>
      </div>
      <div className="space-y-5">
        <Card className="p-5 space-y-4">
          <Skeleton className="h-4 w-1/2" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="w-7 h-7 rounded-full shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-2.5 w-1/2" />
              </div>
            </div>
          ))}
        </Card>
        <Card className="p-5 space-y-3">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-2 w-full rounded-full" />
        </Card>
      </div>
    </div>
  )
}

function TaskDetail() {
  const { id } = useParams()
  const task = useTask(id)
  const me = useUser()
  const navigate = useNavigate()
  const commentRef = useRef(null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (id) {
      tasksStore.loadOne(id)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false))
    }
  }, [id])

  const pageTitle = useMemo(() => {
    if (!task) return ''
    return `${task.subject} — ${task.requester}`
  }, [task])

  if (loading && !task) {
    return (
      <AppShell title="Loading task…" back={{ to: '/tasks', label: 'Back to inbox' }}>
        <TaskDetailSkeleton />
      </AppShell>
    )
  }

  if (!task) {
    return (
      <AppShell title="Task unavailable" back={{ to: '/tasks', label: 'Back to inbox' }}>
        <Card className="max-w-md mx-auto">
          <EmptyState
            icon={IconTasks}
            title="Task not found"
            message={error || 'This task may have been resolved or you may not have access to it.'}
            action={
              <Link to="/tasks">
                <Button variant="secondary" size="sm">Back to inbox</Button>
              </Link>
            }
          />
        </Card>
      </AppShell>
    )
  }

  const handleAction = async (action, comment, signature) => {
    setBusy(action)
    setError('')
    try {
      if (action === 'approve')  await tasksStore.approve(task.id, comment, signature)
      if (action === 'reject')   await tasksStore.reject(task.id, comment, signature)
      if (action === 'changes')  await tasksStore.requestChanges(task.id, comment, signature)
      if (action !== 'changes') {
        setTimeout(() => navigate('/tasks'), 600)
      }
    } catch (err) {
      setError(err.message || 'Action failed')
    } finally {
      setBusy(null)
    }
  }

  const focusComment = () => {
    commentRef.current?.focus()
    commentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleCancel = async () => {
    if (!window.confirm('Cancel this request? This stops the approval and notifies anyone it was waiting on.')) return
    setBusy('cancel')
    setError('')
    try {
      await tasksStore.cancel(task.executionId)
      setTimeout(() => navigate('/tasks'), 400)
    } catch (err) {
      setError(err.message || 'Could not cancel the request')
      setBusy(null)
    }
  }

  // Only the assignee (or an elevated approver) can act — matches the backend.
  const meId = me?._id ? String(me._id) : null
  const isAssignee = meId && String(task.assignedToId) === meId
  const canAct = isAssignee || APPROVER_ROLES.has(me?.role?.name)

  // Request-level status (the whole chain) drives the requester's summary text.
  const reqStatus = requestStatus(task)
  const reqResolved = reqStatus === 'Approved' || reqStatus === 'Rejected'
  const currentApprover =
    (task.approvalChain || []).find((s) => s.isCurrent || s.status === 'pending')?.assignee ||
    task.approver

  return (
    <AppShell
      title={pageTitle}
      back={{ to: '/tasks', label: 'Back to inbox' }}
      actions={
        <Button variant="secondary" size="sm" icon={IconEdit} onClick={focusComment}>
          Comment
        </Button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-fade-in">
        <div className="lg:col-span-2">
          <SubmissionDetails task={task} />
          <PriorForms task={task} />
          <PriorDocuments task={task} />
          {canAct ? (
            task.actionType === 'submit' ? (
              <SubmitActions
                task={task}
                onSubmitted={() => setTimeout(() => navigate('/tasks'), 600)}
              />
            ) : task.actionType === 'review' ? (
              <ReviewActions
                task={task}
                onReviewed={() => setTimeout(() => navigate('/tasks'), 600)}
              />
            ) : (
              <ApprovalActions
                task={task}
                onAction={handleAction}
                commentRef={commentRef}
                busy={busy}
                error={error}
              />
            )
          ) : (
            <Card className="mt-5">
              <CardHeader
                title="Your request"
                actions={<Badge tone={statusPill(reqStatus).tone} dot>{statusPill(reqStatus).label}</Badge>}
              />
              <div className="px-5 pb-5">
                <p className="text-sm text-gray-500">
                  {reqResolved
                    ? `This request has been ${reqStatus.toLowerCase()}.`
                    : `This request is awaiting approval${currentApprover ? ` from ${currentApprover}` : ''}. You'll be notified when there's an update.`}
                </p>
                {task.canCancel && !reqResolved && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <Button
                      variant="dangerGhost"
                      size="sm"
                      icon={IconClose}
                      onClick={handleCancel}
                      disabled={busy === 'cancel'}
                      loading={busy === 'cancel'}
                      className="border border-red-200"
                    >
                      {busy === 'cancel' ? 'Cancelling…' : 'Cancel request'}
                    </Button>
                    {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
                  </div>
                )}
              </div>
            </Card>
          )}
          <SubmittedForm task={task} />
          <SubmittedFiles task={task} />
        </div>

        <aside className="space-y-5">
          <ApprovalChain task={task} />
          <ApprovalHistory task={task} />
          <SlaStatus task={task} />
        </aside>
      </div>
    </AppShell>
  )
}

export default TaskDetail
