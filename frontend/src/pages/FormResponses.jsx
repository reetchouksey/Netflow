// Builder-only viewer for a form's submissions (internal + public).
// Lists every FormResponse for one form in a table and exports to CSV.

import React, { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { formsStore } from '../lib/formsStore'
import { toAbsoluteUrl } from '../utils/api'
import { initials } from '../utils/auth'
import { Button, Badge, Table, Card, EmptyState, SkeletonRows } from '../components/ui'
import { IconDownload, IconForms } from '../components/icons'

const formatDateTime = (iso) => {
  try { return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) } catch { return '' }
}

const submitterName = (r) =>
  r.submittedBy?.name || r.submittedByExternal?.name || ''
const submitterEmail = (r) =>
  r.submittedBy?.email || r.submittedByExternal?.email || ''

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

// ---------- value rendering ----------
function CellValue({ field, value }) {
  if (value === undefined || value === null || value === '') {
    return <span className="text-gray-300">—</span>
  }
  switch (field.type) {
    case 'file':
      return typeof value === 'object' && value.url ? (
        <a href={toAbsoluteUrl(value.url)} target="_blank" rel="noreferrer" className="text-indigo-600 hover:text-indigo-700 underline">
          {value.name || 'Attachment'}
        </a>
      ) : <span className="text-gray-300">—</span>
    case 'checkbox':
      return <span className="text-gray-800">{value ? 'Yes' : 'No'}</span>
    case 'grid': {
      const rows = Array.isArray(value) ? value : []
      const cols = field.columns || []
      if (rows.length === 0) return <span className="text-gray-300">—</span>
      return (
        <table className="text-xs border border-gray-200 rounded-lg overflow-hidden">
          <thead>
            <tr className="bg-gray-50">
              {cols.map((c) => (
                <th key={c.id} className="px-2 py-1 text-left font-medium text-gray-500 border-b border-gray-200 whitespace-nowrap">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c.id} className="px-2 py-1 border-b border-gray-100 whitespace-nowrap">{r[c.id] ?? ''}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )
    }
    default:
      return <span className="text-gray-800 whitespace-pre-wrap">{String(value)}</span>
  }
}

// ---------- CSV ----------
const csvValue = (field, value) => {
  if (value === undefined || value === null) return ''
  if (field.type === 'file') return typeof value === 'object' ? `${value.name || ''} ${value.url ? toAbsoluteUrl(value.url) : ''}`.trim() : ''
  if (field.type === 'checkbox') return value ? 'Yes' : 'No'
  if (field.type === 'grid') {
    const rows = Array.isArray(value) ? value : []
    const cols = field.columns || []
    return rows.map((r) => cols.map((c) => `${c.label}: ${r[c.id] ?? ''}`).join('; ')).join(' | ')
  }
  return String(value)
}

function SubmitterCell({ response }) {
  const name = submitterName(response)
  const email = submitterEmail(response)
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
          name ? colourForName(name) : 'bg-gray-100 text-gray-400'
        }`}
      >
        {name ? initials(name) : '?'}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-gray-800 font-medium">
          {name || <span className="text-gray-400 font-normal">Anonymous</span>}
        </p>
        {email && <p className="text-xs text-gray-400 truncate">{email}</p>}
      </div>
    </div>
  )
}

function FormResponses() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = () => {
    setLoading(true)
    formsStore.responses(id)
      .then((d) => { setData(d); setError('') })
      .catch((err) => setError(err.message || 'Failed to load responses'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id])

  const fields = useMemo(
    () => (data?.form?.fields || []).filter((f) => f.type !== 'repeater'),
    [data]
  )
  const responses = data?.responses || []

  const exportCsv = () => {
    const esc = (s) => `"${String(s ?? '').replaceAll('"', '""')}"`
    const headers = ['#', 'Submitted at', 'Submitted by', 'Email', 'Source', ...fields.map((f) => f.label)]
    const lines = [headers.map(esc).join(',')]
    responses.forEach((r, i) => {
      const cells = [
        i + 1,
        formatDateTime(r.createdAt),
        submitterName(r) || 'Anonymous',
        submitterEmail(r),
        r.source || 'internal',
        ...fields.map((f) => csvValue(f, r.formData?.[f.id]))
      ]
      lines.push(cells.map(esc).join(','))
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const safe = (data?.form?.title || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    a.href = url
    a.download = `${safe || 'form'}-responses.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const title = data?.form?.title ? `${data.form.title} — Responses` : 'Responses'
  const subtitle = loading ? 'Loading…' : `${responses.length} ${responses.length === 1 ? 'response' : 'responses'}`

  const columns = [
    {
      key: 'submitted',
      label: 'Submitted',
      cellClassName: 'whitespace-nowrap text-gray-500 align-top',
      render: (r) => formatDateTime(r.createdAt),
    },
    {
      key: 'by',
      label: 'Submitted by',
      cellClassName: 'whitespace-nowrap align-top',
      render: (r) => <SubmitterCell response={r} />,
    },
    {
      key: 'source',
      label: 'Source',
      cellClassName: 'whitespace-nowrap align-top',
      render: (r) => (
        <Badge tone={r.source === 'public' ? 'green' : 'gray'} dot>
          {r.source === 'public' ? 'Public' : 'Internal'}
        </Badge>
      ),
    },
    ...fields.map((f) => ({
      key: f.id,
      label: f.label,
      cellClassName: 'max-w-xs align-top',
      render: (r) => <CellValue field={f} value={r.formData?.[f.id]} />,
    })),
  ]

  return (
    <AppShell
      title={title}
      subtitle={subtitle}
      back={{ to: '/forms', label: 'Back to forms' }}
      actions={
        <>
          <Button variant="ghost" onClick={load}>
            Refresh
          </Button>
          <Button
            variant="secondary"
            icon={IconDownload}
            onClick={exportCsv}
            disabled={loading || responses.length === 0}
          >
            Export CSV
          </Button>
        </>
      }
    >
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 animate-fade-in">{error}</div>
      )}

      {loading ? (
        <SkeletonRows rows={6} />
      ) : responses.length === 0 ? (
        <Card className="animate-fade-in">
          <EmptyState
            icon={IconForms}
            title="No responses yet"
            message="Share the form's public link to start collecting submissions."
          />
        </Card>
      ) : (
        <Table columns={columns} rows={responses} rowKey={(r) => r._id} className="animate-fade-in" />
      )}
    </AppShell>
  )
}

export default FormResponses
