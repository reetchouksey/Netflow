import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import NewFormModal from '../components/NewFormModal'
import QuotaNotice from '../components/QuotaNotice'
import { useForms, formsStore, FORM_CATEGORIES } from '../lib/formsStore'
import { useQuota } from '../lib/subscription'
import { useUser } from '../utils/auth'
import { canCreateForm, canSubmitForms, canEditForm, scopedDepartment, canActOnDepartment } from '../utils/permissions'
import {
  Button,
  Badge,
  StatusBadge,
  Table,
  Select,
  SearchInput,
  Card,
  EmptyState,
  ConfirmModal,
  Pagination,
  toast,
} from '../components/ui'
import { IconPlus, IconEdit, IconTrash, IconForms, IconExternal } from '../components/icons'

const PER_PAGE = 10

const categoryStyles = {
  'Company-wide': 'bg-sky-50 text-sky-700 ring-sky-600/10',
  HR: 'bg-pink-50 text-pink-700 ring-pink-600/10',
  Finance: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  Procurement: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  IT: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  Operations: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  Marketing: 'bg-purple-50 text-purple-700 ring-purple-600/10',
  Sales: 'bg-rose-50 text-rose-700 ring-rose-600/10',
  Legal: 'bg-slate-100 text-slate-700 ring-slate-600/10',
}

const formatDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

function CategoryPill({ category }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${
        categoryStyles[category] || 'bg-gray-100 text-gray-600 ring-gray-500/10'
      }`}
    >
      {category}
    </span>
  )
}

function Forms() {
  const navigate = useNavigate()
  const forms = useForms()
  const me = useUser()
  const canCreate = canCreateForm(me)
  const canSubmit = canSubmitForms(me)
  const canEdit = canEditForm(me)
  const [search, setSearch] = useState('')
  const [newOpen, setNewOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [stopTarget, setStopTarget] = useState(null)

  const buildUrl = (token) => `${window.location.origin}/f/${token}`
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true } catch { return false }
  }
  const shareForm = async (f) => {
    try {
      const target = f.isPublic && f.publicToken ? f : await formsStore.setPublic(f.id, true)
      const url = buildUrl(target.publicToken)
      const ok = await copyText(url)
      window.prompt(ok ? 'Public link (copied to clipboard):' : 'Public link — copy it:', url)
    } catch (err) {
      window.alert(err.message || 'Could not create a public link.')
    }
  }
  const copyLink = async (f) => {
    const url = buildUrl(f.publicToken)
    const ok = await copyText(url)
    if (!ok) window.prompt('Public link — copy it:', url)
  }
  const confirmStopSharing = async () => {
    const f = stopTarget
    setStopTarget(null)
    if (!f) return
    try { await formsStore.setPublic(f.id, false) } catch (err) { window.alert(err.message || 'Failed to update sharing.') }
  }
  const confirmDelete = () => {
    const f = deleteTarget
    setDeleteTarget(null)
    if (!f) return
    formsStore.remove(f.id)
  }
  // Department managers default to their own department; admins see all.
  const [categoryFilter, setCategoryFilter] = useState(() => scopedDepartment(me) || 'All categories')
  const [statusFilter, setStatusFilter] = useState('All status')

  // Department managers are hard-scoped to their own department; admins see all.
  const scopedDept = scopedDepartment(me)
  const scopedForms = useMemo(
    () => (scopedDept ? forms.filter((f) => f.category === scopedDept) : forms),
    [forms, scopedDept]
  )

  const filtered = useMemo(() => {
    return scopedForms.filter((f) => {
      const matchesSearch =
        !search.trim() ||
        f.name.toLowerCase().includes(search.toLowerCase()) ||
        (f.description || '').toLowerCase().includes(search.toLowerCase())
      const matchesCat = categoryFilter === 'All categories' || f.category === categoryFilter
      const matchesStatus = statusFilter === 'All status' || f.status === statusFilter
      return matchesSearch && matchesCat && matchesStatus
    })
  }, [scopedForms, search, categoryFilter, statusFilter])

  // Client-side pagination (data is already fully loaded in the store).
  const [page, setPage] = useState(1)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to page 1 when the filtered set changes
  useEffect(() => { setPage(1) }, [search, categoryFilter, statusFilter])
  const pageItems = useMemo(() => filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE), [filtered, page])

  const published = scopedForms.filter((f) => f.status === 'Published').length
  const totalSubmissions = scopedForms.reduce((sum, f) => sum + (f.submissions || 0), 0)

  const subtitle = `${scopedForms.length} total · ${published} published · ${totalSubmissions} submissions`

  // The plan allowance covers the whole workspace, so it counts every form —
  // not just the ones a department manager is scoped to see.
  const quota = useQuota('forms', forms.length)
  const startNewForm = () => {
    if (quota.atLimit) {
      toast.error(quota.blockedMessage)
      return
    }
    setNewOpen(true)
  }

  const actions = canCreate ? (
    <Button icon={IconPlus} onClick={startNewForm} title={quota.atLimit ? quota.blockedMessage : undefined}>
      New form
    </Button>
  ) : null

  const columns = [
    {
      key: 'name',
      label: 'Form',
      render: (f) => (
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 flex items-center gap-1.5">
            {f.name}
            {f.isPublic && <Badge tone="green">Public</Badge>}
          </p>
          {f.description && <p className="text-xs text-gray-500 mt-0.5">{f.description}</p>}
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (f) => <CategoryPill category={f.category} />,
    },
    { key: 'fields', label: 'Fields', render: (f) => f.fields },
    { key: 'submissions', label: 'Submissions', render: (f) => f.submissions ?? 0 },
    {
      key: 'status',
      label: 'Status',
      render: (f) =>
        canCreate && canActOnDepartment(me, f.category) ? (
          <button
            type="button"
            onClick={() => formsStore.togglePublished(f.id)}
            title="Toggle status"
            className="cursor-pointer transition-transform active:scale-95"
          >
            <StatusBadge status={f.status} />
          </button>
        ) : (
          <StatusBadge status={f.status} />
        ),
    },
    {
      key: 'created',
      label: 'Created',
      cellClassName: 'whitespace-nowrap text-xs text-gray-500',
      render: (f) => formatDate(f.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (f) => {
        // Managers manage only their own department's forms; admins manage all.
        // "Fill" (submitting a request) stays available regardless of department.
        const actable = canActOnDepartment(me, f.category)
        const lockedTitle = `Read-only — ${f.category} is outside your department`
        return (
          <div className="flex items-center gap-1.5">
            {canSubmit && f.status === 'Published' && f.fields > 0 && (
              <Button size="xs" onClick={() => navigate(`/forms/${f.id}/fill`)} title="Fill this form">
                Fill
              </Button>
            )}
            {canSubmit && f.status === 'Published' && f.fields === 0 && (
              <Button size="xs" disabled title="Form has no fields">
                Fill
              </Button>
            )}
            {canCreate && (
              <Button
                size="xs"
                variant="secondary"
                onClick={() => navigate(`/forms/${f.id}/responses`)}
                disabled={!actable}
                title={!actable ? lockedTitle : 'View collected responses'}
              >
                Responses
              </Button>
            )}
            {canCreate && actable && f.status === 'Published' && (
              f.isPublic ? (
                <>
                  <Button
                    size="xs"
                    variant="secondary"
                    icon={IconExternal}
                    onClick={() => copyLink(f)}
                    title="Copy the public link"
                  >
                    Copy link
                  </Button>
                  <Button
                    size="xs"
                    variant="dangerGhost"
                    onClick={() => setStopTarget(f)}
                    title="Stop sharing"
                  >
                    Stop
                  </Button>
                </>
              ) : (
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() => shareForm(f)}
                  title="Create a public share link"
                >
                  Share
                </Button>
              )
            )}
            {canEdit && (
              <Button
                size="xs"
                variant="ghost"
                icon={IconEdit}
                onClick={() => navigate(`/forms/${f.id}/edit`)}
                disabled={!actable}
                title={!actable ? lockedTitle : 'Edit form'}
                aria-label="Edit form"
              />
            )}
            {canCreate && (
              <Button
                size="xs"
                variant="dangerGhost"
                icon={IconTrash}
                onClick={() => setDeleteTarget(f)}
                disabled={!actable}
                title={!actable ? lockedTitle : 'Delete form permanently'}
                aria-label="Delete form permanently"
              />
            )}
          </div>
        )
      },
    },
  ]

  return (
    <AppShell title="Forms" subtitle={subtitle} actions={actions}>
      {canCreate && <QuotaNotice quota={quota} />}

      <div className="flex flex-col md:flex-row gap-3 md:items-center mb-4 animate-fade-in">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search forms..."
          className={scopedDept ? 'flex-1' : 'flex-1 max-w-xs'}
        />
        {/* Category filter is Admin-only. Managers are locked to their department. */}
        {!scopedDept && (
          <div className="w-full md:w-44">
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option>All categories</option>
              {FORM_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </div>
        )}
        <div className="w-full md:w-36">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option>All status</option>
            <option>Published</option>
            <option>Draft</option>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="animate-fade-in">
          <EmptyState
            icon={IconForms}
            title={forms.length === 0 ? 'No forms yet' : 'No matching forms'}
            message={
              forms.length === 0
                ? canCreate
                  ? 'No forms yet. Create your first one to get started.'
                  : 'No forms have been published yet. Ask an Admin or Manager to create one.'
                : 'No forms match your filters.'
            }
            action={
              forms.length === 0 && canCreate ? (
                <Button icon={IconPlus} onClick={startNewForm}>
                  Create form
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <>
          <Table columns={columns} rows={pageItems} rowKey={(f) => f.id} className="animate-fade-in" />
          <Pagination totalItems={filtered.length} itemsPerPage={PER_PAGE} currentPage={page} onPageChange={setPage} />
        </>
      )}

      <NewFormModal open={newOpen} onClose={() => setNewOpen(false)} />

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete form"
        message="Permanently delete this form and all its submissions? This cannot be undone."
        confirmLabel="Delete form"
        danger
      />
      <ConfirmModal
        open={!!stopTarget}
        onClose={() => setStopTarget(null)}
        onConfirm={confirmStopSharing}
        title="Stop sharing"
        message="Stop sharing? The public link will stop working until you share again."
        confirmLabel="Stop sharing"
        danger
      />
    </AppShell>
  )
}

export default Forms
