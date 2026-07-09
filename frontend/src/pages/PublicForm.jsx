// Standalone, unauthenticated public form page (like a Google Form).
// Reached at /f/:token — renders a published+public form, lets anyone fill and
// submit it. No AppShell, no auth, no workflow. Self-contained renderers so it
// never depends on the authenticated `api` wrapper (which redirects on 401).

import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { API_BASE, toAbsoluteUrl } from '../utils/api'
import { fieldMaxMb } from '../utils/uploads'
import { Button, Card, Skeleton } from '../components/ui'
import { IconCheck, IconAlert, IconForms } from '../components/icons'

const inputCls =
  'w-full px-3.5 py-2.5 text-sm text-gray-800 rounded-xl border border-gray-200 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-300 transition'
const inputErrorCls = 'border-red-300 focus:ring-red-200 focus:border-red-300'

// --- tiny fetch helpers (no auth headers, no redirect-on-401) ---------------
async function readJson(res) {
  const text = await res.text()
  let data = {}
  if (text) { try { data = JSON.parse(text) } catch { data = { error: text } } }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

async function publicUpload(token, file, maxMb) {
  const fd = new FormData()
  fd.append('file', file)
  const res = await fetch(
    `${API_BASE}/api/public/forms/${token}/upload?maxMb=${maxMb}`,
    { method: 'POST', body: fd }
  )
  const data = await readJson(res)
  return data.file
}

// --- field renderers (mirrors FillForm, but uploads via the public route) ---
function FileField({ token, value, onChange, maxMb }) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > maxMb * 1024 * 1024) {
      setUploadError(`File is too large. Max ${maxMb} MB.`)
      onChange('')
      e.target.value = ''
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const saved = await publicUpload(token, file, maxMb)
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

function FieldRow({ token, field, value, onChange, error }) {
  const cls = `${inputCls} ${error ? inputErrorCls : ''}`

  const renderInput = () => {
    switch (field.type) {
      case 'textarea':
        return <textarea rows={4} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder || ''} className={`${cls} resize-y`} />
      case 'number':
        return <input type="number" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder || ''} className={cls} />
      case 'date':
        return <input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls} />
      case 'dropdown':
        return (
          <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cls}>
            <option value="">— Select —</option>
            {(field.options || []).map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )
      case 'checkbox':
        return (
          <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-400" />
            <span>{field.placeholder || 'Yes'}</span>
          </label>
        )
      case 'signature':
        return <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="Type your full name to sign" className={`${cls} font-medium italic`} />
      case 'file':
        return <FileField token={token} value={value} onChange={onChange} maxMb={fieldMaxMb(field)} />
      case 'radio':
        return (
          <div className="space-y-2">
            {(field.options || []).map((opt) => (
              <label key={opt} className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer">
                <input type="radio" name={field.id} value={opt} checked={value === opt} onChange={(e) => onChange(e.target.value)} className="w-4 h-4 border-gray-300 text-indigo-600 focus:ring-indigo-400" />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        )
      case 'grid':
        return <GridField field={field} value={value} onChange={onChange} />
      case 'repeater':
        return <div className="text-xs text-gray-500 italic">This field type isn&apos;t supported here.</div>
      case 'text':
      default:
        return <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder || ''} className={cls} />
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

// ---------- standalone page shell (no AppShell — this page is public) -------

function BrandMark({ className = 'w-9 h-9' }) {
  return (
    <div className={`${className} rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-600 flex items-center justify-center shadow-sm shrink-0`}>
      <svg viewBox="0 0 24 24" className="w-1/2 h-1/2 text-white" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 19V5l12 14V5" />
      </svg>
    </div>
  )
}

function Page({ children }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/60 via-gray-50 to-gray-50">
      <main className="max-w-2xl mx-auto px-4 pt-10 pb-6">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <BrandMark className="w-10 h-10" />
          <div className="leading-tight">
            <p className="text-gray-900 font-bold tracking-tight text-[15px]">NetFlow</p>
            <p className="text-[10px] text-gray-400 mt-0.5">Workflow Automation</p>
          </div>
        </div>
        <div className="animate-slide-up">{children}</div>
      </main>
      <footer className="max-w-2xl mx-auto px-4 pb-10 text-center text-xs text-gray-400">
        Powered by NetFlow · Never submit passwords through this form.
      </footer>
    </div>
  )
}

function PublicForm() {
  const { token } = useParams()

  const [form, setForm] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)

  const [values, setValues] = useState({})
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-existing reset when the token changes, kept behavior-identical
    setLoading(true)
    fetch(`${API_BASE}/api/public/forms/${token}`)
      .then(readJson)
      .then((data) => { if (!cancelled) setForm(data.form) })
      .catch((err) => { if (!cancelled) setLoadError(err.message || 'Failed to load form') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [token])

  const visibleFields = useMemo(
    () => (form?.fields || []).filter((f) => f.type !== 'repeater'),
    [form]
  )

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
        if (rows.length === 0) errs[f.id] = `${f.label} needs at least one row`
        else if (rows.some((r) => cols.some((c) => cellEmpty(r[c.id])))) errs[f.id] = `Fill every cell in ${f.label}`
        continue
      }
      const isEmpty = v === undefined || v === null || v === '' || (f.type === 'checkbox' && v === false)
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
      const res = await fetch(`${API_BASE}/api/public/forms/${token}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formData: values, submitter: { name, email } })
      })
      await readJson(res)
      setDone(true)
    } catch (err) {
      setSubmitError(err.message || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  const resetForAnother = () => {
    setValues({})
    setName('')
    setEmail('')
    setFieldErrors({})
    setSubmitError('')
    setDone(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) {
    return (
      <Page>
        <Card className="p-6 space-y-5">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </Card>
      </Page>
    )
  }

  if (loadError || !form) {
    return (
      <Page>
        <Card className="p-10 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-200 flex items-center justify-center mb-4">
            <IconForms className="w-6 h-6 text-gray-400" />
          </div>
          <h1 className="text-lg font-bold text-gray-900 tracking-tight">Form unavailable</h1>
          <p className="text-sm text-gray-500 mt-1.5">{loadError || 'This form is not available.'}</p>
        </Card>
      </Page>
    )
  }

  if (done) {
    return (
      <Page>
        <Card className="p-10 text-center animate-scale-in">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-lg shadow-emerald-500/25 flex items-center justify-center mb-4">
            <IconCheck className="w-7 h-7 text-white" strokeWidth={2.5} />
          </div>
          <h1 className="text-lg font-bold text-gray-900 tracking-tight">Thanks — your response was recorded</h1>
          <p className="text-sm text-gray-500 mt-1.5">You can safely close this page.</p>
          <Button variant="secondary" onClick={resetForAnother} className="mt-6">
            Submit another response
          </Button>
        </Card>
      </Page>
    )
  }

  return (
    <Page>
      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500" />
        <div className="px-6 pt-6 pb-5 border-b border-gray-100">
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">{form.title}</h1>
          {form.description && <p className="text-sm text-gray-500 mt-1.5 whitespace-pre-wrap">{form.description}</p>}
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {visibleFields.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">This form has no fields to fill.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-gray-100">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Your name <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="e.g. Acme Supplies Ltd." />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Your email <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="you@company.com" />
                </div>
              </div>

              {visibleFields.map((f) => (
                <FieldRow
                  key={f.id}
                  token={token}
                  field={f}
                  value={values[f.id]}
                  onChange={(v) => setFieldValue(f.id, v)}
                  error={fieldErrors[f.id]}
                />
              ))}
            </>
          )}

          {submitError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              <IconAlert className="w-4 h-4 mt-0.5 shrink-0" />
              {submitError}
            </div>
          )}

          {visibleFields.length > 0 && (
            <div className="flex items-center justify-end pt-4 border-t border-gray-100">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                disabled={submitting}
              >
                {submitting ? 'Submitting…' : 'Submit'}
              </Button>
            </div>
          )}
        </form>
      </Card>
    </Page>
  )
}

export default PublicForm
