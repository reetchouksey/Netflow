// M1 - Phase 2 - FillForm.jsx
// Render a published form by id, validate required fields, POST to
// /api/forms/:id/submit, and surface whether the linked workflow fired.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { api, toAbsoluteUrl } from '../utils/api'
import { useUser } from '../utils/auth'
import { formsStore } from '../lib/formsStore'
import { fieldMaxMb, MAX_UPLOAD_MB } from '../utils/uploads'
import { Button, Card, Badge, EmptyState, Skeleton } from '../components/ui'
import { IconCheck, IconForms, IconAlert, IconTasks } from '../components/icons'

const inputCls =
  'w-full px-3.5 py-2.5 text-sm text-gray-800 rounded-xl border border-gray-200 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-300 transition'

const inputErrorCls =
  'border-red-300 focus:ring-red-200 focus:border-red-300'

// Heuristic prefill: match a text field's label to the signed-in user's own
// details so they don't retype their name/email/department every time. The
// exclude-list keeps it from grabbing "Manager name", "Company name", etc.
function buildUserPrefill(fields, me) {
  if (!me) return {}
  const role = me.role?.name
  const seed = {}
  for (const f of fields || []) {
    if (f.type !== 'text') continue
    const l = (f.label || '').toLowerCase()
    let v
    if (/e-?mail/.test(l)) v = me.email
    else if (l.includes('department') || l.includes('dept')) v = me.department
    else if (l.includes('designation') || l.includes('role')) v = role
    else if (
      l.includes('name') &&
      !/(company|manager|supervisor|project|product|brand|supplier|vendor|contact|father|spouse|guardian|account)/.test(l)
    ) v = me.name
    if (v) seed[f.id] = v
  }
  return seed
}

// Uploads the chosen file to /api/uploads and stores { name, url, mime, size }
// as the field value, so the approver can later open the actual attachment.
function FileField({ value, onChange, maxMb = MAX_UPLOAD_MB }) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    // Block oversize files up front so the user gets instant feedback instead
    // of waiting for the server to reject the upload.
    if (file.size > maxMb * 1024 * 1024) {
      setUploadError(`File is too large. Max ${maxMb} MB.`)
      onChange('')
      e.target.value = ''
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const { file: saved } = await api.upload(file, maxMb)
      onChange(saved)
    } catch (err) {
      setUploadError(err.message || 'Upload failed')
      onChange('')
    } finally {
      setUploading(false)
    }
  }

  const current = value && typeof value === 'object' && value.url ? value : null

  return (
    <div>
      <input
        type="file"
        onChange={handleFile}
        disabled={uploading}
        className="block w-full text-sm text-gray-600 rounded-xl border border-dashed border-gray-300 px-3 py-2.5 hover:border-indigo-300 transition file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:text-xs file:font-semibold hover:file:bg-indigo-100 disabled:opacity-60"
      />
      {!uploading && !uploadError && <p className="mt-1.5 text-xs text-gray-400">Max {maxMb} MB</p>}
      {uploading && <p className="mt-1.5 text-xs text-gray-500">Uploading…</p>}
      {uploadError && <p className="mt-1.5 text-xs text-red-600">{uploadError}</p>}
      {current && !uploading && (
        <p className="mt-1.5 text-xs text-emerald-700 inline-flex items-center gap-1">
          <IconCheck className="w-3.5 h-3.5" />
          Uploaded:{' '}
          <a href={toAbsoluteUrl(current.url)} target="_blank" rel="noreferrer" className="underline hover:text-emerald-800 font-medium">
            {current.name}
          </a>
        </p>
      )}
    </div>
  )
}

// One editable cell inside a grid/table row, rendered per its column type.
function GridCell({ col, value, onChange }) {
  const cls =
    'w-full px-2.5 py-1.5 text-sm rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition'
  switch (col.type) {
    case 'number':
      return <input type="number" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls} />
    case 'date':
      return <input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls} />
    case 'dropdown':
      return (
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">—</option>
          {(col.options || []).map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      )
    default:
      return <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls} />
  }
}

// A table/grid field: fixed columns (set by the form designer), and the
// respondent adds/removes as many rows as needed. Value = array of row objects
// keyed by column id: [{ [colId]: cellValue }, ...].
function GridField({ field, value, onChange }) {
  const cols = field.columns || []
  const rows = Array.isArray(value) ? value : []

  const addRow = () => onChange([...rows, {}])
  const removeRow = (i) => onChange(rows.filter((_, idx) => idx !== i))
  const setCell = (i, colId, v) =>
    onChange(rows.map((r, idx) => (idx === i ? { ...r, [colId]: v } : r)))

  return (
    <div>
      <div className="overflow-x-auto border border-gray-200 rounded-xl">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50/80">
              {cols.map((c) => (
                <th key={c.id} className="px-3 py-2 text-left text-xs font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">
                  {c.label}
                </th>
              ))}
              <th className="w-8 border-b border-gray-200" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={cols.length + 1} className="px-3 py-4 text-center text-xs text-gray-400">
                  No rows yet — click &ldquo;Add row&rdquo;.
                </td>
              </tr>
            )}
            {rows.map((row, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c.id} className="px-2 py-1.5 border-b border-gray-100 align-top">
                    <GridCell col={c} value={row[c.id]} onChange={(v) => setCell(i, c.id, v)} />
                  </td>
                ))}
                <td className="px-1 py-1.5 border-b border-gray-100 text-center align-top">
                  <button
                    type="button"
                    onClick={() => removeRow(i)}
                    title="Remove row"
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 transition"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={addRow}
        className="mt-2.5 px-3.5 py-2 rounded-xl border border-dashed border-gray-300 text-xs font-semibold text-gray-600 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/50 transition"
      >
        + Add row
      </button>
    </div>
  )
}

function FieldRow({ field, value, onChange, error }) {
  const cls = `${inputCls} ${error ? inputErrorCls : ''}`

  const renderInput = () => {
    switch (field.type) {
      case 'textarea':
        return (
          <textarea
            rows={4}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || ''}
            className={`${cls} resize-y`}
          />
        )
      case 'date':
        return (
          <input
            type="date"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className={cls}
          />
        )
      case 'dropdown':
        return (
          <select
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className={cls}
          >
            <option value="">— Select —</option>
            {(field.options || []).map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )
      case 'checkbox':
        return (
          <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={!!value}
              onChange={(e) => onChange(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-400"
            />
            <span>{field.placeholder || 'Yes'}</span>
          </label>
        )
      case 'signature':
        return (
          <input
            type="text"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type your full name to sign"
            className={`${cls} font-medium italic`}
          />
        )
      case 'file':
        return <FileField value={value} onChange={onChange} maxMb={fieldMaxMb(field)} />

      case 'radio':
        return (
          <div className="space-y-2">
            {(field.options || []).map((opt) => (
              <label key={opt} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                <input
                  type="radio"
                  name={field.id}
                  value={opt}
                  checked={value === opt}
                  onChange={(e) => onChange(e.target.value)}
                  className="w-4 h-4 border-gray-300 text-indigo-600 focus:ring-indigo-400"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        )
      case 'grid':
        return <GridField field={field} value={value} onChange={onChange} />

      case 'repeater':
        return (
          <div className="text-xs text-gray-500 italic">
            Repeater fields aren&apos;t supported in this view.
          </div>
        )
      case 'text':
      default:
        return (
          <input
            type="text"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || ''}
            className={cls}
          />
        )
    }
  }

  return (
    <div>
      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
        {field.label}
        {field.required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {renderInput()}
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function FillFormSkeleton() {
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <Card className="p-6 space-y-3">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3 w-2/3" />
      </Card>
      <Card className="p-6 space-y-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
        <Skeleton className="h-10 w-full" />
      </Card>
    </div>
  )
}

function FillForm() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [form, setForm] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)

  const [values, setValues] = useState({})
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [result, setResult] = useState(null)

  const me = useUser()
  const prefilled = useRef(false)

  useEffect(() => {
    let cancelled = false
    api.get(`/api/forms/${id}`)
      .then((data) => {
        if (cancelled) return
        setForm(data.form)
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(err.message || 'Failed to load form')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [id])

  // Auto-fill fields that look like the signed-in user's own details. Runs once
  // when the form + user are ready, and never overwrites anything already typed.
  useEffect(() => {
    if (prefilled.current || !form || !me) return
    const seed = buildUserPrefill(form.fields || [], me)
    if (Object.keys(seed).length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing one-shot prefill, kept behavior-identical
      setValues((prev) => ({ ...seed, ...prev }))
    }
    prefilled.current = true
  }, [form, me])

  const visibleFields = useMemo(() => {
    if (!form?.fields) return []
    return form.fields.filter((f) => f.type !== 'repeater')
  }, [form])

  const setFieldValue = (fieldId, v) => {
    setValues((prev) => ({ ...prev, [fieldId]: v }))
    setFieldErrors((prev) => (prev[fieldId] ? { ...prev, [fieldId]: '' } : prev))
    setSubmitError('')
  }

  const validate = () => {
    const errs = {}
    for (const f of visibleFields) {
      if (!f.required) continue
      const v = values[f.id]
      if (f.type === 'grid') {
        const rows = Array.isArray(v) ? v : []
        const cols = f.columns || []
        const cellEmpty = (cell) => cell === undefined || cell === null || String(cell).trim() === ''
        if (rows.length === 0) {
          errs[f.id] = `${f.label} needs at least one row`
        } else if (rows.some((r) => cols.some((c) => cellEmpty(r[c.id])))) {
          errs[f.id] = `Fill every cell in ${f.label}`
        }
        continue
      }
      const isEmpty =
        v === undefined ||
        v === null ||
        v === '' ||
        (f.type === 'checkbox' && v === false)
      if (isEmpty) errs[f.id] = `${f.label} is required`
    }
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    const errs = validate()
    setFieldErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    try {
      const data = await formsStore.submit(id, values)
      setResult(data)
    } catch (err) {
      setSubmitError(err.message || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  // ---------- render states ----------

  if (loading) {
    return (
      <AppShell title="Loading form…">
        <FillFormSkeleton />
      </AppShell>
    )
  }

  if (loadError || !form) {
    return (
      <AppShell title="Form unavailable" back={{ to: '/forms', label: 'Back to forms' }}>
        <Card className="max-w-md mx-auto">
          <EmptyState
            icon={IconForms}
            title="Form not found"
            message={loadError || 'This form may have been removed or you may not have access to it.'}
            action={
              <Link to="/forms">
                <Button variant="secondary" size="sm">Back to forms</Button>
              </Link>
            }
          />
        </Card>
      </AppShell>
    )
  }

  if (form.status !== 'published') {
    return (
      <AppShell title={form.title} back={{ to: '/forms', label: 'Back to forms' }}>
        <Card className="max-w-md mx-auto">
          <EmptyState
            icon={IconForms}
            title="This form isn't published yet"
            message={`An admin needs to publish "${form.title}" before it can accept submissions.`}
            action={
              <Link to="/forms">
                <Button variant="secondary" size="sm">Back to forms</Button>
              </Link>
            }
          />
        </Card>
      </AppShell>
    )
  }

  if (result) {
    return (
      <AppShell title={form.title} back={{ to: '/forms', label: 'Back to forms' }}>
        <Card className="max-w-xl mx-auto p-8 text-center animate-scale-in">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-lg shadow-emerald-500/25 flex items-center justify-center mb-4">
            <IconCheck className="w-7 h-7 text-white" strokeWidth={2.5} />
          </div>
          <h2 className="text-lg font-bold text-gray-900 tracking-tight">Submitted</h2>
          <p className="text-sm text-gray-500 mt-1">Your response was recorded.</p>

          {result.workflowTriggered ? (
            <div className="mt-5 flex items-start gap-2.5 text-left p-3.5 rounded-xl bg-indigo-50 border border-indigo-100 text-sm text-indigo-800">
              <IconTasks className="w-4 h-4 mt-0.5 shrink-0 text-indigo-500" />
              <span>
                Approval workflow started. The first approver has been notified
                and the task is now in their inbox.
              </span>
            </div>
          ) : (
            <div className="mt-5 flex items-start gap-2.5 text-left p-3.5 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-800">
              <IconAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
              <span>
                No published workflow is linked to this form, so no approval
                task was created.
              </span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-center gap-2.5">
            <Link to="/forms">
              <Button variant="secondary">Back to forms</Button>
            </Link>
            <Link to="/tasks">
              <Button variant="primary">View my tasks</Button>
            </Link>
          </div>
        </Card>
      </AppShell>
    )
  }

  const requiredCount = visibleFields.filter((f) => f.required).length

  return (
    <AppShell
      title={form.title}
      back={{ to: '/forms', label: 'Back to forms' }}
      actions={
        <Button variant="secondary" size="sm" onClick={() => navigate('/forms')}>
          Cancel
        </Button>
      }
    >
      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
        {/* Form header card */}
        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500" />
          <div className="px-6 py-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100/70 flex items-center justify-center shrink-0">
              <IconForms className="w-5 h-5 text-indigo-500" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-gray-900 tracking-tight">{form.title}</h2>
                {form.category && <Badge tone="brand">{form.category}</Badge>}
              </div>
              {form.description && (
                <p className="text-sm text-gray-500 mt-1 whitespace-pre-wrap">{form.description}</p>
              )}
              <p className="text-xs text-gray-400 mt-2">
                {visibleFields.length} field{visibleFields.length === 1 ? '' : 's'}
                {requiredCount > 0 && ` · ${requiredCount} required`}
              </p>
            </div>
          </div>
        </Card>

        <form onSubmit={handleSubmit} noValidate>
          <Card className="p-6 space-y-5">
            {visibleFields.length === 0 && (
              <EmptyState
                icon={IconForms}
                title="This form has no fields to fill"
                message={`An admin needs to add fields to "${form.title}" before it can accept submissions.`}
                action={
                  <Link to="/forms">
                    <Button variant="secondary" size="sm">Back to forms</Button>
                  </Link>
                }
              />
            )}

            {visibleFields.map((f) => (
              <FieldRow
                key={f.id}
                field={f}
                value={values[f.id]}
                onChange={(v) => setFieldValue(f.id, v)}
                error={fieldErrors[f.id]}
              />
            ))}

            {submitError && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                <IconAlert className="w-4 h-4 mt-0.5 shrink-0" />
                {submitError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-gray-100">
              <Button variant="secondary" onClick={() => navigate('/forms')}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                disabled={submitting || visibleFields.length === 0}
              >
                {submitting ? 'Submitting…' : 'Submit'}
              </Button>
            </div>
          </Card>
        </form>
      </div>
    </AppShell>
  )
}

export default FillForm
