import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import QuotaNotice from '../components/QuotaNotice'
import { formsStore, useForms } from '../lib/formsStore'
import { FORM_TEMPLATES } from '../lib/formTemplates'
import { useQuota } from '../lib/subscription'
import { api } from '../utils/api'
import { fieldMaxMb, MAX_UPLOAD_MB } from '../utils/uploads'
import { Button, Card, Field, Input, Select, Modal, EmptyState, toast } from '../components/ui'
import {
  IconEye,
  IconCheck,
  IconSparkles,
  IconTrash,
  IconClose,
  IconPlus,
  IconForms,
  IconEdit,
  IconAlert,
  IconChevronDown,
} from '../components/icons'

const FIELD_TYPES = [
  {
    type: 'text',
    label: 'Text input',
    defaults: { label: 'Untitled field', placeholder: '', required: false, multiline: false, maxLength: null },
  },
  {
    type: 'dropdown',
    label: 'Dropdown',
    defaults: { label: 'Select an option', placeholder: 'Choose...', required: false, options: ['Option 1', 'Option 2'] },
  },
  {
    type: 'date',
    label: 'Date picker',
    defaults: { label: 'Pick a date', required: false },
  },
  {
    type: 'file',
    label: 'File upload',
    defaults: { label: 'Upload file', required: false, fileTypes: 'PDF / DOCX', maxSize: 5 },
  },
  {
    type: 'checkbox',
    label: 'Checkbox',
    defaults: { label: 'Check this box', required: false },
  },
  {
    type: 'signature',
    label: 'Signature',
    defaults: { label: 'Signature', required: false },
  },
  {
    type: 'number',
    label: 'Number',
    defaults: { label: 'Enter a number', placeholder: '', required: false, min: null, max: null },
  },
  {
    type: 'radio',
    label: 'Radio group',
    defaults: { label: 'Choose one', required: false, options: ['Option 1', 'Option 2'] },
  },
  {
    type: 'grid',
    label: 'Table / Grid',
    defaults: {
      label: 'Table',
      required: false,
      columns: [{ id: 'c1', label: 'Column 1', type: 'text' }],
    },
  },
]

// Small stroke icons for each palette field type (kept local to the builder).
const TYPE_ICON_PATHS = {
  text: <path d="M4 6h16M4 11h12M4 16h8" />,
  dropdown: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M9 11l3 3 3-3" /></>,
  date: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  file: <><path d="M13 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V9l-6-6z" /><path d="M13 3v6h6" /></>,
  checkbox: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 12.5l2 2 4-4.5" /></>,
  signature: <><path d="M16.5 3.5a2.1 2.1 0 013 3L9 17l-4 1 1-4L16.5 3.5z" /><path d="M4 21h16" /></>,
  number: <path d="M9 4L7 20M17 4l-2 16M5 9h15M4 15h15" />,
  radio: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /></>,
  grid: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10M15 10v10" /></>,
}

function TypeIcon({ type, className = 'w-4 h-4' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {TYPE_ICON_PATHS[type] || TYPE_ICON_PATHS.text}
    </svg>
  )
}

const newFieldId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`

// Clone grid columns with fresh ids so duplicated/added grids never share the
// same column objects (which would alias edits across separate fields).
const freshColumns = (cols) =>
  (Array.isArray(cols) ? cols : []).map((c) => ({
    ...c,
    id: newFieldId(),
    options: Array.isArray(c.options) ? [...c.options] : undefined,
  }))

const seededFields = () => [
  { id: newFieldId(), type: 'text', label: 'Employee name', placeholder: 'Jane Doe', required: true, multiline: false, maxLength: null },
  { id: newFieldId(), type: 'dropdown', label: 'Leave type', placeholder: 'Select leave type', required: true, options: ['Annual leave', 'Sick leave', 'Casual leave', 'Maternity/Paternity'] },
  { id: newFieldId(), type: 'date', label: 'Start date', required: true },
  { id: newFieldId(), type: 'date', label: 'End date', required: true },
  { id: newFieldId(), type: 'text', label: 'Reason', placeholder: 'Briefly explain', required: false, multiline: true, maxLength: 300 },
  { id: newFieldId(), type: 'file', label: 'Attach document', required: true, fileTypes: 'PDF / DOCX', maxSize: 5 },
]

const subtitleFor = (f) => {
  const req = f.required ? 'Required' : 'Optional'
  switch (f.type) {
    case 'text':
      return f.multiline
        ? `Text area · ${req}${f.maxLength ? ` — max ${f.maxLength} chars` : ''}`
        : `Text input · ${req}`
    case 'dropdown':
      return `Dropdown · ${(f.options || []).join(' / ') || 'no options'}`
    case 'date':
      return `Date picker · ${req}`
    case 'file':
      return `File upload · ${f.fileTypes || 'Any file'} up to ${fieldMaxMb(f)} MB`
    case 'checkbox':
      return `Checkbox · ${req}`
    case 'signature':
      return `Signature · ${req}`
    case 'number':
      return `Number · ${req}`
    case 'radio':
      return `Radio · ${(f.options || []).join(' / ') || 'no options'}`
    case 'grid': {
      const n = (f.columns || []).length
      return `Table · ${n} column${n === 1 ? '' : 's'}`
    }
    default:
      return f.type
  }
}

function FieldPalette({ onAdd }) {
  return (
    <Card className="w-52 xl:w-56 shrink-0 flex flex-col min-h-0 overflow-hidden">
      <div className="px-4 pt-4 pb-3 border-b border-gray-100">
        <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Field types</p>
        <p className="text-[11px] text-gray-400 mt-0.5">Drag onto the canvas or click to add</p>
      </div>
      <ul className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {FIELD_TYPES.map((t) => (
          <li key={t.type}>
            <button
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-field-type', t.type)
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onClick={() => onAdd(t.type)}
              className="group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border border-gray-200/80 bg-white text-left transition-all duration-150 hover:border-indigo-200 hover:bg-indigo-50/40 hover:shadow-card cursor-grab active:cursor-grabbing active:scale-[0.98]"
            >
              <span className="w-7 h-7 rounded-lg bg-gray-50 border border-gray-100 text-gray-500 flex items-center justify-center shrink-0 transition group-hover:bg-white group-hover:border-indigo-100 group-hover:text-indigo-600">
                <TypeIcon type={t.type} />
              </span>
              <span className="text-[13px] font-medium text-gray-700 group-hover:text-indigo-700 truncate">{t.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// MIME type used to distinguish a "reorder existing field" drag from a
// "drop a new field type from the palette" drag.
const REORDER_MIME = 'application/x-field-id'

function FieldCard({
  field,
  index,
  total,
  selected,
  dropPosition, // null | 'before' | 'after' — shows the drop indicator line
  onSelect,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onMoveUp,
  onMoveDown,
}) {
  return (
    <div
      onClick={() => onSelect(field.id)}
      onDragOver={(e) => onDragOver(e, field.id)}
      onDragLeave={() => onDragLeave(field.id)}
      onDrop={(e) => onDrop(e, field.id)}
      onDragEnd={onDragEnd}
      className={`group relative flex items-start gap-3 px-3.5 py-3.5 rounded-xl border bg-white cursor-pointer transition-all duration-150 ${
        selected
          ? 'border-indigo-300 ring-2 ring-indigo-100 shadow-card'
          : 'border-gray-200/80 shadow-card hover:border-gray-300/80 hover:shadow-card-hover'
      }`}
    >
      {/* drop-target indicator line */}
      {dropPosition === 'before' && (
        <span className="absolute -top-[5px] left-2 right-2 h-[3px] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
      )}
      {dropPosition === 'after' && (
        <span className="absolute -bottom-[5px] left-2 right-2 h-[3px] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
      )}

      {/* drag handle — initiates the reorder drag */}
      <button
        type="button"
        draggable
        onDragStart={(e) => onDragStart(e, field.id)}
        onClick={(e) => e.stopPropagation()}
        title="Drag to reorder"
        aria-label="Drag to reorder"
        className="mt-2 w-5 h-6 rounded-md text-gray-300 hover:text-gray-500 hover:bg-gray-100 flex items-center justify-center cursor-grab active:cursor-grabbing transition shrink-0"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" />
          <circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" />
          <circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" />
        </svg>
      </button>

      <span
        className={`mt-0.5 w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition ${
          selected
            ? 'bg-gradient-to-br from-indigo-50 to-violet-50 border-indigo-100/70 text-indigo-600'
            : 'bg-gray-50 border-gray-100 text-gray-400 group-hover:text-indigo-500'
        }`}
      >
        <TypeIcon type={field.type} className="w-[18px] h-[18px]" />
      </span>

      <div className="flex-1 min-w-0 pt-0.5">
        <p className="text-sm font-semibold text-gray-800 truncate">
          {field.label}
          {field.required && <span className="text-red-500 ml-0.5">*</span>}
        </p>
        <p className="text-xs text-gray-500 mt-0.5 truncate">{subtitleFor(field)}</p>
      </div>

      <div className={`flex items-center gap-1 pt-1 transition ${selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
        {/* keyboard / no-drag fallback: up + down arrows */}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onMoveUp(field.id) }}
          disabled={index === 0}
          title="Move up"
          aria-label="Move field up"
          className="w-7 h-7 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent flex items-center justify-center transition"
        >
          <IconChevronDown className="w-3.5 h-3.5 rotate-180" strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onMoveDown(field.id) }}
          disabled={index === total - 1}
          title="Move down"
          aria-label="Move field down"
          className="w-7 h-7 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent flex items-center justify-center transition"
        >
          <IconChevronDown className="w-3.5 h-3.5" strokeWidth={2.4} />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDuplicate(field.id)
          }}
          title="Duplicate"
          aria-label="Duplicate field"
          className="w-7 h-7 rounded-lg text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 flex items-center justify-center transition"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7v10a2 2 0 002 2h7M16 5H8a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V9l-4-4z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(field.id)
          }}
          title="Delete"
          aria-label="Delete field"
          className="w-7 h-7 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 flex items-center justify-center transition"
        >
          <IconTrash className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

const inputCls =
  'w-full px-3.5 py-2.5 text-sm text-gray-800 rounded-xl border border-gray-200 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-300 transition'

const checkboxCls =
  'w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-400'

function FieldSettings({ field, onChange, onDelete }) {
  if (!field) {
    return (
      <Card className="w-72 xl:w-80 shrink-0 flex flex-col min-h-0 overflow-hidden">
        <div className="px-4 pt-4 pb-3 border-b border-gray-100">
          <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Field settings</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          <EmptyState
            icon={IconEdit}
            title="No field selected"
            message="Select a field on the canvas to configure it."
          />
        </div>
      </Card>
    )
  }

  const update = (patch) => onChange({ ...field, ...patch })
  const typeLabel = FIELD_TYPES.find((t) => t.type === field.type)?.label || field.type

  return (
    <Card className="w-72 xl:w-80 shrink-0 flex flex-col min-h-0 overflow-hidden">
      <div className="px-4 pt-4 pb-3 border-b border-gray-100">
        <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">Field settings</p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="flex items-center gap-3 rounded-xl border border-indigo-100/70 bg-gradient-to-br from-indigo-50/70 to-violet-50/70 px-3 py-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <TypeIcon type={field.type} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate">{field.label}</p>
            <p className="text-xs text-gray-500">{typeLabel} field selected</p>
          </div>
        </div>

        <Field label="Field label" className="mb-3">
          <Input type="text" value={field.label} onChange={(e) => update({ label: e.target.value })} />
        </Field>

        {(field.type === 'text' || field.type === 'dropdown' || field.type === 'number') && (
          <Field label="Placeholder" className="mb-3">
            <Input type="text" value={field.placeholder || ''} onChange={(e) => update({ placeholder: e.target.value })} />
          </Field>
        )}

        {field.type === 'text' && (
          <>
            <label className="flex items-center gap-2 mb-3 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={!!field.multiline}
                onChange={(e) => update({ multiline: e.target.checked })}
                className={checkboxCls}
              />
              Multiline (text area)
            </label>
            {field.multiline && (
              <Field label="Max length (characters)" className="mb-3">
                <Input
                  type="number"
                  min="1"
                  value={field.maxLength ?? ''}
                  onChange={(e) => update({ maxLength: e.target.value ? Number(e.target.value) : null })}
                />
              </Field>
            )}
          </>
        )}

        {(field.type === 'dropdown' || field.type === 'radio') && (
          <div className="mb-3">
            <span className="block text-xs font-semibold text-gray-700 mb-1.5">Options</span>
            <div className="space-y-1.5">
              {(field.options || []).map((opt, idx) => (
                <div key={idx} className="flex gap-1.5">
                  <Input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...field.options]
                      next[idx] = e.target.value
                      update({ options: next })
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => update({ options: field.options.filter((_, i) => i !== idx) })}
                    title="Remove option"
                    aria-label="Remove option"
                    className="w-9 shrink-0 rounded-xl border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition flex items-center justify-center"
                  >
                    <IconClose className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={IconPlus}
              className="mt-2 w-full"
              onClick={() => update({ options: [...(field.options || []), `Option ${(field.options?.length || 0) + 1}`] })}
            >
              Add option
            </Button>
          </div>
        )}

        {field.type === 'grid' && (
          <div className="mb-3">
            <span className="block text-xs font-semibold text-gray-700 mb-1.5">Columns</span>
            <div className="space-y-2">
              {(field.columns || []).map((col, idx) => {
                const setCol = (patch) =>
                  update({ columns: field.columns.map((c, i) => (i === idx ? { ...c, ...patch } : c)) })
                return (
                  <div key={col.id} className="rounded-xl border border-gray-200 bg-gray-50/50 p-2 space-y-1.5">
                    <div className="flex gap-1.5">
                      <Input
                        type="text"
                        value={col.label}
                        onChange={(e) => setCol({ label: e.target.value })}
                        placeholder="Column name"
                      />
                      <button
                        type="button"
                        onClick={() => update({ columns: field.columns.filter((_, i) => i !== idx) })}
                        title="Remove column"
                        aria-label="Remove column"
                        className="w-9 shrink-0 rounded-xl border border-gray-200 bg-white text-gray-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition flex items-center justify-center"
                      >
                        <IconClose className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <Select
                      value={col.type}
                      onChange={(e) => {
                        const t = e.target.value
                        setCol({ type: t, options: t === 'dropdown' ? (col.options || ['Option 1']) : undefined })
                      }}
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="dropdown">Dropdown</option>
                      <option value="date">Date</option>
                    </Select>
                    {col.type === 'dropdown' && (
                      <Input
                        type="text"
                        value={(col.options || []).join(', ')}
                        onChange={(e) =>
                          setCol({ options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })
                        }
                        placeholder="Option 1, Option 2"
                      />
                    )}
                  </div>
                )
              })}
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={IconPlus}
              className="mt-2 w-full"
              onClick={() =>
                update({
                  columns: [
                    ...(field.columns || []),
                    { id: newFieldId(), label: `Column ${(field.columns?.length || 0) + 1}`, type: 'text' },
                  ],
                })
              }
            >
              Add column
            </Button>
          </div>
        )}

        {field.type === 'file' && (
          <>
            <Field label="Allowed file types" className="mb-3">
              <Input
                type="text"
                value={field.fileTypes || ''}
                placeholder="e.g. PDF / DOCX"
                onChange={(e) => update({ fileTypes: e.target.value })}
              />
            </Field>
            <Field label="Max size (MB)" hint={`Up to ${MAX_UPLOAD_MB} MB per file.`} className="mb-3">
              <Input
                type="number"
                min={1}
                max={MAX_UPLOAD_MB}
                value={field.maxSize ?? ''}
                placeholder="e.g. 25"
                onChange={(e) => update({ maxSize: Number(e.target.value) || '' })}
              />
            </Field>
          </>
        )}

        {field.type === 'number' && (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <Field label="Min">
              <Input
                type="number"
                value={field.min ?? ''}
                onChange={(e) => update({ min: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </Field>
            <Field label="Max">
              <Input
                type="number"
                value={field.max ?? ''}
                onChange={(e) => update({ max: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </Field>
          </div>
        )}

        <div className="rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-2.5 space-y-2.5 mb-4">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!!field.required}
              onChange={(e) => update({ required: e.target.checked })}
              className={checkboxCls}
            />
            Required field
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={!!field.conditionalLogic}
              onChange={(e) => update({ conditionalLogic: e.target.checked })}
              className={checkboxCls}
            />
            Conditional logic
          </label>
        </div>

        <Button
          variant="dangerGhost"
          icon={IconTrash}
          className="w-full border border-red-200"
          onClick={() => onDelete(field.id)}
        >
          Delete field
        </Button>
      </div>
    </Card>
  )
}

function PreviewModal({ open, onClose, name, fields }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Form preview"
      subtitle="This is how respondents will see your form."
      size="md"
    >
      <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-3 sm:p-4">
        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500" />
          <div className="px-6 pt-5 pb-4 flex items-start gap-3.5 border-b border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100/70 flex items-center justify-center shrink-0">
              <IconForms className="w-5 h-5 text-indigo-500" />
            </div>
            <div className="min-w-0 pt-0.5">
              <h2 className="text-base font-bold text-gray-900 tracking-tight truncate">{name || 'Untitled form'}</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {fields.length} field{fields.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <form className="px-6 py-5 space-y-4" onSubmit={(e) => e.preventDefault()}>
            {fields.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No fields yet.</p>
            ) : (
              fields.map((f) => <PreviewField key={f.id} field={f} />)
            )}

            {fields.length > 0 && (
              <Button type="submit" variant="primary" size="lg" className="w-full mt-2">
                Submit
              </Button>
            )}
          </form>
        </Card>
      </div>
    </Modal>
  )
}

function PreviewField({ field }) {
  const label = (
    <label className="block text-sm font-medium text-gray-700 mb-1.5">
      {field.label}
      {field.required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  )

  switch (field.type) {
    case 'text':
      return (
        <div>
          {label}
          {field.multiline ? (
            <textarea
              rows={3}
              maxLength={field.maxLength || undefined}
              placeholder={field.placeholder}
              className={`${inputCls} resize-none`}
            />
          ) : (
            <input type="text" placeholder={field.placeholder} className={inputCls} />
          )}
        </div>
      )
    case 'dropdown':
      return (
        <div>
          {label}
          <select className={inputCls} defaultValue="">
            <option value="" disabled>{field.placeholder || 'Choose...'}</option>
            {(field.options || []).map((opt) => (
              <option key={opt}>{opt}</option>
            ))}
          </select>
        </div>
      )
    case 'date':
      return (
        <div>
          {label}
          <input type="date" className={inputCls} />
        </div>
      )
    case 'file':
      return (
        <div>
          {label}
          <input
            type="file"
            className="block w-full text-sm text-gray-600 rounded-xl border border-dashed border-gray-300 px-3 py-2.5 hover:border-indigo-300 transition file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:text-xs file:font-semibold hover:file:bg-indigo-100"
          />
          <p className="mt-1.5 text-xs text-gray-400">{field.fileTypes || 'Any file'} up to {fieldMaxMb(field)} MB</p>
        </div>
      )
    case 'number':
      return (
        <div>
          {label}
          <input
            type="number"
            min={field.min ?? undefined}
            max={field.max ?? undefined}
            placeholder={field.placeholder}
            className={inputCls}
          />
        </div>
      )
    case 'checkbox':
      return (
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" className={checkboxCls} />
          {field.label}
          {field.required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )
    case 'signature':
      return (
        <div>
          {label}
          <div className="h-24 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/80 flex items-center justify-center text-xs text-gray-400">
            Sign here
          </div>
        </div>
      )
    case 'radio':
      return (
        <div>
          {label}
          <div className="space-y-1.5">
            {(field.options || []).map((opt) => (
              <label key={opt} className="flex items-center gap-2 text-sm text-gray-700">
                <input type="radio" name={`preview-${field.id}`} className="w-4 h-4 border-gray-300 text-indigo-600 focus:ring-indigo-400" />
                {opt}
              </label>
            ))}
          </div>
        </div>
      )
    case 'grid':
      return (
        <div>
          {label}
          <div className="overflow-x-auto border border-gray-200 rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  {(field.columns || []).map((c) => (
                    <th key={c.id} className="px-3 py-2 text-left text-xs font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {(field.columns || []).map((c) => (
                    <td key={c.id} className="px-3 py-2.5 border-b border-gray-100 text-gray-300">—</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-xs text-gray-400">Respondents can add rows when filling.</p>
        </div>
      )
    default:
      return null
  }
}

function NewForm() {
  const navigate = useNavigate()
  const { id: editId } = useParams()
  const [searchParams] = useSearchParams()
  const isEditMode = !!editId

  // Editing an existing form consumes nothing new, so only creates are capped.
  const quota = useQuota('forms', useForms().length)

  // How the builder was opened from the "New form" chooser:
  //   ?template=<id> → seed a ready-made template
  //   ?ai=1          → start blank and focus the AI prompt box
  //   ?blank=1       → start with no fields
  // (no param keeps the legacy default: a seeded Leave Request form)
  const templateId = searchParams.get('template')
  const aiMode = searchParams.get('ai') === '1'
  const blankMode = searchParams.get('blank') === '1'
  const template = !isEditMode && templateId
    ? FORM_TEMPLATES.find((t) => t.id === templateId) || null
    : null

  const [name, setName] = useState(() => {
    if (isEditMode) return ''
    if (template) return template.name
    if (aiMode || blankMode) return ''
    return 'Leave Request Form'
  })
  const [fields, setFields] = useState(() => {
    if (isEditMode || aiMode || blankMode) return []
    if (template) {
      return template.fields.map((f) => ({
        ...f,
        id: newFieldId(),
        options: Array.isArray(f.options) ? [...f.options] : f.options,
        columns: f.type === 'grid' ? freshColumns(f.columns) : f.columns,
      }))
    }
    return seededFields()
  })
  const [loadError, setLoadError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  // AI Form Builder
  const [aiAvailable, setAiAvailable] = useState(false)
  const [aiPrompt, setAiPrompt] = useState(() => searchParams.get('prompt') || '')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const aiInputRef = useRef(null)

  // In edit mode, fetch the existing form and populate state.
  useEffect(() => {
    if (!editId) return
    ;(async () => {
      try {
        const { form } = await api.get(`/api/forms/${editId}`)
        setName(form.title || '')
        setFields(Array.isArray(form.fields) ? form.fields : [])
      } catch (err) {
        setLoadError(err.message || 'Could not load form')
      }
    })()
  }, [editId])

  // Is the AI form-builder available? (server has an LLM key configured)
  useEffect(() => {
    let cancelled = false
    api.get('/api/forms/ai-status')
      .then((d) => { if (!cancelled) setAiAvailable(!!d.aiConfigured) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  // Opened via the chooser's AI option → bring the prompt box into focus.
  useEffect(() => {
    if (aiMode && aiAvailable && aiInputRef.current) {
      aiInputRef.current.focus()
      try { aiInputRef.current.scrollIntoView({ block: 'center' }) } catch { /* noop */ }
    }
  }, [aiMode, aiAvailable])

  // Reorder drag state. `draggingId` is the field being moved, `dropTarget`
  // is `{ id, position: 'before' | 'after' }` for the indicator line.
  const [draggingId, setDraggingId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  const selectedField = useMemo(() => fields.find((f) => f.id === selectedId) || null, [fields, selectedId])

  const addField = (type, atEnd = true) => {
    const def = FIELD_TYPES.find((t) => t.type === type)
    if (!def) return
    const id = newFieldId()
    const newField = { id, type, ...def.defaults, label: def.defaults.label }
    if (Array.isArray(def.defaults.options)) newField.options = [...def.defaults.options]
    if (type === 'grid') newField.columns = freshColumns(def.defaults.columns)
    setFields((prev) => (atEnd ? [...prev, newField] : [newField, ...prev]))
    setSelectedId(id)
  }

  // Turn a plain-English description into fields via the server's Gemini client,
  // then merge them into the builder (assigning fresh ids on the client).
  const generateWithAI = async () => {
    const prompt = aiPrompt.trim()
    if (!prompt || aiBusy) return
    setAiBusy(true)
    setAiError('')
    try {
      const res = await api.post('/api/forms/ai-draft', { prompt })
      const incoming = (res.fields || []).map((f) => ({
        ...f,
        id: newFieldId(),
        columns: f.type === 'grid' ? freshColumns(f.columns) : f.columns,
      }))
      if (!incoming.length) {
        setAiError('No fields were generated. Try rephrasing.')
        return
      }
      const replace =
        fields.length === 0 ||
        window.confirm('Replace the current fields with the AI-generated ones?\n\nOK = replace · Cancel = add them below your existing fields.')
      setFields((prev) => (replace ? incoming : [...prev, ...incoming]))
      setSelectedId(incoming[0].id)
      if (res.title && (!name.trim() || name === 'Leave Request Form')) setName(res.title)
      setAiPrompt('')
    } catch (err) {
      setAiError(err.message || 'AI generation failed. Please try again.')
    } finally {
      setAiBusy(false)
    }
  }

  const updateField = (updated) =>
    setFields((prev) => prev.map((f) => (f.id === updated.id ? updated : f)))

  const duplicateField = (id) => {
    const idx = fields.findIndex((f) => f.id === id)
    if (idx === -1) return
    const src = fields[idx]
    const newField = { ...src, id: newFieldId(), label: `${src.label} (copy)` }
    if (Array.isArray(src.options)) newField.options = [...src.options]
    if (src.type === 'grid') newField.columns = freshColumns(src.columns)
    const next = [...fields]
    next.splice(idx + 1, 0, newField)
    setFields(next)
    setSelectedId(newField.id)
  }

  const deleteField = (id) => {
    setFields((prev) => prev.filter((f) => f.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  // ---------- reorder via drag handle ----------
  const moveField = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return
    setFields((prev) => {
      if (fromIdx >= prev.length || toIdx >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, moved)
      return next
    })
  }

  const moveUp = (id) => {
    const idx = fields.findIndex((f) => f.id === id)
    if (idx > 0) moveField(idx, idx - 1)
  }
  const moveDown = (id) => {
    const idx = fields.findIndex((f) => f.id === id)
    if (idx >= 0 && idx < fields.length - 1) moveField(idx, idx + 1)
  }

  const handleReorderStart = (e, id) => {
    e.dataTransfer.setData(REORDER_MIME, id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggingId(id)
  }

  const handleReorderOver = (e, overId) => {
    // Only react to OUR drag, not the "drop a new palette field" drag.
    if (!draggingId || draggingId === overId) return
    if (!e.dataTransfer.types.includes(REORDER_MIME)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const rect = e.currentTarget.getBoundingClientRect()
    const isAbove = (e.clientY - rect.top) < rect.height / 2
    setDropTarget({ id: overId, position: isAbove ? 'before' : 'after' })
  }

  const handleReorderLeave = (overId) => {
    setDropTarget((dt) => (dt?.id === overId ? null : dt))
  }

  const handleReorderDrop = (e, overId) => {
    if (!draggingId || draggingId === overId) {
      setDraggingId(null)
      setDropTarget(null)
      return
    }
    e.preventDefault()
    e.stopPropagation()

    const fromIdx = fields.findIndex((f) => f.id === draggingId)
    let toIdx = fields.findIndex((f) => f.id === overId)
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingId(null)
      setDropTarget(null)
      return
    }
    const position = dropTarget?.id === overId ? dropTarget.position : 'after'
    if (position === 'after') toIdx += 1
    // Removing the source first shifts later indices down by one.
    if (fromIdx < toIdx) toIdx -= 1
    moveField(fromIdx, toIdx)

    setDraggingId(null)
    setDropTarget(null)
  }

  const handleReorderEnd = () => {
    setDraggingId(null)
    setDropTarget(null)
  }

  const handleDiscard = () => {
    if (window.confirm('Discard this form? Unsaved changes will be lost.')) {
      navigate('/forms')
    }
  }

  const [saving, setSaving] = useState(false)

  const persist = async (status) => {
    // Catches anyone who reached the builder directly by URL while the
    // workspace is already at its plan's form allowance.
    if (!isEditMode && quota.atLimit) {
      toast.error(quota.blockedMessage)
      return
    }
    if (!name.trim()) {
      window.alert('Give the form a name first.')
      return
    }
    if (fields.length === 0) {
      window.alert('Add at least one field before saving.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        description: `${fields.length} field form`,
        fields,
      }
      let saved
      if (isEditMode) {
        saved = await formsStore.update(editId, payload)
      } else {
        saved = await formsStore.add(payload)
      }
      // Only call publish when explicitly requested AND the form isn't already
      // published (avoids a redundant round-trip when editing a live form).
      if (status === 'Published' && saved.status !== 'Published') {
        await formsStore.publish(saved.id)
      }
      navigate('/forms')
    } catch (err) {
      window.alert(err.message || 'Failed to save the form')
    } finally {
      setSaving(false)
    }
  }

  if (loadError) {
    return (
      <AppShell title={isEditMode ? 'Edit form' : 'New form'} back={{ to: '/forms', label: 'Back to forms' }}>
        <Card className="max-w-md mx-auto">
          <EmptyState
            icon={IconAlert}
            title="Could not load form"
            message={loadError}
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate('/forms')}>
                Back to forms
              </Button>
            }
          />
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell
      title={isEditMode ? 'Edit form' : 'Form builder'}
      subtitle={
        isEditMode
          ? 'Update the fields below, then save or publish your changes.'
          : 'Drag fields from the palette onto the canvas, then configure each one.'
      }
      back={{ to: '/forms', label: 'Back to forms' }}
      actions={
        <>
          <Button variant="ghost" onClick={handleDiscard} disabled={saving}>
            Discard
          </Button>
          <Button variant="secondary" onClick={() => persist('Draft')} disabled={saving}>
            {saving ? 'Saving…' : 'Save draft'}
          </Button>
          <Button variant="secondary" icon={IconEye} onClick={() => setPreviewOpen(true)} disabled={saving}>
            Preview
          </Button>
          <Button variant="primary" icon={IconCheck} onClick={() => persist('Published')} disabled={saving}>
            {saving ? 'Publishing…' : 'Publish'}
          </Button>
        </>
      }
      mainClass="flex-1 flex flex-col p-4 sm:p-6 overflow-hidden"
    >
      {!isEditMode && quota.atLimit && <QuotaNotice quota={quota} className="mb-3 shrink-0" />}

      <div className="flex-1 flex gap-4 xl:gap-5 min-h-0 animate-fade-in">
        <FieldPalette onAdd={(type) => addField(type, true)} />

        <main className="flex-1 min-w-0 overflow-y-auto pb-2 pr-0.5">
          <div className="max-w-3xl mx-auto">
            <Card className="p-4 sm:p-5 mb-4">
              <Field label="Form name">
                <Input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Leave Request Form"
                />
              </Field>
            </Card>

            {aiAvailable && (
              <div className="mb-4 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/70 shadow-card p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
                    <IconSparkles className="w-4 h-4" strokeWidth={1.8} />
                  </span>
                  <span className="text-sm font-semibold text-gray-900">Generate with AI</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    ref={aiInputRef}
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') generateWithAI() }}
                    placeholder='e.g. "Leave request form with dates, reason, and manager"'
                    disabled={aiBusy}
                    className="flex-1"
                  />
                  <Button
                    variant="primary"
                    icon={IconSparkles}
                    onClick={generateWithAI}
                    loading={aiBusy}
                    disabled={aiBusy || !aiPrompt.trim()}
                    className="whitespace-nowrap"
                  >
                    {aiBusy ? 'Generating…' : 'Generate'}
                  </Button>
                </div>
                {aiError && <p className="mt-2 text-xs text-red-600">{aiError}</p>}
                <p className="mt-2 text-[11px] text-gray-400">
                  AI generates the form fields based on the description.
                </p>
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'copy'
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                const type = e.dataTransfer.getData('application/x-field-type')
                if (type) addField(type, false)
              }}
              className={`mb-4 px-5 py-4 rounded-2xl border-2 border-dashed text-center text-sm flex items-center justify-center gap-2 transition ${
                dragOver
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-gray-200 text-gray-400 hover:border-gray-300'
              }`}
            >
              <IconPlus className="w-4 h-4" strokeWidth={2.2} />
              Drag fields here from the left panel
            </div>

            <div className="space-y-2.5">
              {fields.map((f, idx) => (
                <FieldCard
                  key={f.id}
                  field={f}
                  index={idx}
                  total={fields.length}
                  selected={selectedId === f.id}
                  dropPosition={dropTarget?.id === f.id ? dropTarget.position : null}
                  onSelect={setSelectedId}
                  onDuplicate={duplicateField}
                  onDelete={deleteField}
                  onDragStart={handleReorderStart}
                  onDragOver={handleReorderOver}
                  onDragLeave={handleReorderLeave}
                  onDrop={handleReorderDrop}
                  onDragEnd={handleReorderEnd}
                  onMoveUp={moveUp}
                  onMoveDown={moveDown}
                />
              ))}
              {fields.length === 0 && (
                <Card>
                  <EmptyState
                    icon={IconForms}
                    title="No fields yet"
                    message="Add fields from the palette on the left, or describe your form and let AI draft it."
                  />
                </Card>
              )}
            </div>
          </div>
        </main>

        <FieldSettings field={selectedField} onChange={updateField} onDelete={deleteField} />
      </div>

      <PreviewModal open={previewOpen} onClose={() => setPreviewOpen(false)} name={name} fields={fields} />
    </AppShell>
  )
}

export default NewForm
