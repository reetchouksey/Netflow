// NewRequestModal.jsx
// "Create a new request" picker opened from the top bar. Lists the published
// request forms the signed-in user can submit; choosing one goes straight to
// its fill page. Works the same for employees, managers and admins.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForms } from '../lib/formsStore'
import { Modal, SearchInput, Badge, EmptyState } from './ui'
import { IconForms, IconChevronRight } from './icons'

const CATEGORY_TONES = {
  HR: 'blue',
  Finance: 'green',
  IT: 'violet',
  Operations: 'amber',
  Sales: 'red',
  Legal: 'gray',
}

export default function NewRequestModal({ open, onClose }) {
  const navigate = useNavigate()
  const forms = useForms()
  const [query, setQuery] = useState('')

  const published = useMemo(
    () => forms.filter((f) => f.status === 'Published'),
    [forms]
  )

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return published
    return published.filter(
      (f) =>
        (f.name || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q) ||
        (f.category || '').toLowerCase().includes(q)
    )
  }, [published, query])

  const pick = (form) => {
    onClose?.()
    setQuery('')
    navigate(`/forms/${form.id}/fill`)
  }

  return (
    <Modal
      open={open}
      onClose={() => { setQuery(''); onClose?.() }}
      title="Create a new request"
      subtitle="Choose what you want to request — you'll fill in the details next."
      size="lg"
    >
      <SearchInput
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search request types… e.g. leave, expense, access"
        className="mb-4"
      />

      {results.length === 0 ? (
        <EmptyState
          icon={IconForms}
          title={published.length === 0 ? 'No request types available yet' : 'No matches'}
          message={
            published.length === 0
              ? 'There are no published forms to submit right now. Ask a manager or admin to publish one.'
              : `Nothing matches "${query.trim()}". Try a different word.`
          }
        />
      ) : (
        <ul className="divide-y divide-gray-50 -mx-2 max-h-[50vh] overflow-y-auto">
          {results.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => pick(f)}
                className="group w-full flex items-center gap-3 px-2 py-3 rounded-xl text-left transition hover:bg-indigo-50/50"
              >
                <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <IconForms className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-900 truncate">{f.name}</span>
                  <span className="block text-xs text-gray-500 truncate">
                    {f.description || `${f.fields} field${f.fields === 1 ? '' : 's'} to fill`}
                  </span>
                </span>
                <Badge tone={CATEGORY_TONES[f.category] || 'gray'}>{f.category}</Badge>
                <IconChevronRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-500 transition shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
