import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import QuotaNotice from '../components/QuotaNotice'
import { useWorkflows, workflowsStore, WORKFLOW_CATEGORIES } from '../lib/workflowsStore'
import { useQuota } from '../lib/subscription'
import { useUser } from '../utils/auth'
import { canCreateWorkflow, canEditWorkflow, scopedDepartment, canActOnDepartment } from '../utils/permissions'
import {
  Button,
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
import { IconPlus, IconEdit, IconTrash, IconWorkflows } from '../components/icons'

const PER_PAGE = 10

const categoryStyles = {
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

function Workflows() {
  const navigate = useNavigate()
  const workflows = useWorkflows()
  const me = useUser()
  const canCreate = canCreateWorkflow(me)
  const canEdit = canEditWorkflow(me)
  const [search, setSearch] = useState('')
  // Department managers default to their own department; admins see all.
  const [categoryFilter, setCategoryFilter] = useState(() => scopedDepartment(me) || 'All categories')
  const [statusFilter, setStatusFilter] = useState('All status')
  const [deleteTarget, setDeleteTarget] = useState(null)

  // Department managers are hard-scoped to their own department; admins see all.
  // This scoped base drives the table, counts, tabs and the summary line.
  const scopedDept = scopedDepartment(me)
  const scopedWorkflows = useMemo(
    () => (scopedDept ? workflows.filter((w) => w.category === scopedDept) : workflows),
    [workflows, scopedDept]
  )

  const filtered = useMemo(() => {
    return scopedWorkflows.filter((w) => {
      const matchesSearch =
        !search.trim() ||
        w.name.toLowerCase().includes(search.toLowerCase()) ||
        (w.description || '').toLowerCase().includes(search.toLowerCase())
      const matchesCat = categoryFilter === 'All categories' || w.category === categoryFilter
      const matchesStatus = statusFilter === 'All status' || w.status === statusFilter
      return matchesSearch && matchesCat && matchesStatus
    })
  }, [scopedWorkflows, search, categoryFilter, statusFilter])

  // Client-side pagination (workflows are already loaded in the store).
  const [page, setPage] = useState(1)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to page 1 when the filtered set changes
  useEffect(() => { setPage(1) }, [search, categoryFilter, statusFilter])
  const pageItems = useMemo(() => filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE), [filtered, page])

  // Status counts drive the segmented tabs (All / Active / Drafts / Paused),
  // scoped to the manager's department where applicable.
  const counts = useMemo(() => ({
    all: scopedWorkflows.length,
    active: scopedWorkflows.filter((w) => w.status === 'Active').length,
    draft: scopedWorkflows.filter((w) => w.status === 'Draft').length,
    paused: scopedWorkflows.filter((w) => w.status === 'Paused').length,
  }), [scopedWorkflows])

  const statusTabs = useMemo(() => [
    { key: 'All status', label: 'All', count: counts.all },
    { key: 'Active', label: 'Active', count: counts.active },
    { key: 'Draft', label: 'Drafts', count: counts.draft },
    ...(counts.paused > 0 ? [{ key: 'Paused', label: 'Paused', count: counts.paused }] : []),
  ], [counts])

  const confirmDelete = () => {
    const w = deleteTarget
    setDeleteTarget(null)
    if (!w) return
    workflowsStore.remove(w.id)
  }

  // Double-click a row to open the workflow full-page in the builder.
  const openWorkflow = (w) => {
    if (canEdit) navigate(`/workflows/${w.id}/edit`)
  }

  const subtitle = `${scopedWorkflows.length} total · ${scopedWorkflows.filter((w) => w.status === 'Active').length} active`

  // The allowance covers every workflow in the workspace, not only the ones a
  // department manager is scoped to.
  const quota = useQuota('workflows', workflows.length)
  const startNewWorkflow = () => {
    if (quota.atLimit) {
      toast.error(quota.blockedMessage)
      return
    }
    navigate('/workflows/new')
  }

  const actions = canCreate ? (
    <Button icon={IconPlus} onClick={startNewWorkflow} title={quota.atLimit ? quota.blockedMessage : undefined}>
      New workflow
    </Button>
  ) : null

  const columns = [
    {
      key: 'name',
      label: 'Workflow',
      // Wider column + a subtle vertical divider separates "what the workflow
      // is" (name + description) from its metadata columns.
      className: 'border-r border-gray-100 dark:border-white/10',
      cellClassName: 'border-r border-gray-100 dark:border-white/10 min-w-[240px] align-top',
      render: (w) => (
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 dark:text-slate-100">{w.name}</p>
          {w.description && <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{w.description}</p>}
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      cellClassName: 'align-top',
      render: (w) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${
            categoryStyles[w.category] || 'bg-gray-100 text-gray-600 ring-gray-500/10'
          }`}
        >
          {w.category}
        </span>
      ),
    },
    { key: 'steps', label: 'Steps', className: 'text-center', cellClassName: 'text-center align-top', render: (w) => w.steps },
    {
      key: 'status',
      label: 'Status',
      className: 'text-center',
      cellClassName: 'text-center align-top',
      render: (w) =>
        canCreate && canActOnDepartment(me, w.category) ? (
          <button
            type="button"
            onClick={() => workflowsStore.toggleStatus(w.id)}
            title="Toggle status"
            className="cursor-pointer transition-transform active:scale-95"
          >
            <StatusBadge status={w.status} />
          </button>
        ) : (
          <StatusBadge status={w.status} />
        ),
    },
    {
      key: 'created',
      label: 'Created',
      cellClassName: 'whitespace-nowrap text-xs text-gray-500 dark:text-slate-400 align-top',
      render: (w) => formatDate(w.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-center',
      cellClassName: 'align-top',
      render: (w) => {
        // Managers can only act on workflows in their own department; admins on all.
        const actable = canActOnDepartment(me, w.category)
        const lockedTitle = `Read-only — ${w.category} is outside your department`
        return (
          <div className="flex items-center justify-center gap-1.5">
            {canEdit && (
              <Button
                size="xs"
                variant={w.status === 'Draft' ? 'primary' : 'secondary'}
                icon={IconEdit}
                onClick={() => navigate(`/workflows/${w.id}/edit`)}
                disabled={!actable}
                title={!actable ? lockedTitle : (w.status === 'Draft' ? 'Continue editing draft' : 'Edit workflow')}
              >
                {w.status === 'Draft' ? 'Continue' : 'Edit'}
              </Button>
            )}
            {canCreate && (
              <Button
                size="xs"
                variant="dangerGhost"
                icon={IconTrash}
                onClick={() => setDeleteTarget(w)}
                disabled={!actable}
                title={!actable ? lockedTitle : 'Delete workflow permanently'}
                aria-label="Delete workflow permanently"
              />
            )}
            {!canEdit && !canCreate && <span className="text-xs text-gray-300">—</span>}
          </div>
        )
      },
    },
  ]

  return (
    <AppShell title="Workflows" subtitle={subtitle} actions={actions}>
      {canCreate && <QuotaNotice quota={quota} />}

      <div className="flex flex-col gap-3 mb-4 animate-fade-in">
        {/* Status sections — All / Active / Drafts / Paused */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-gray-100 border border-gray-200 self-start flex-wrap">
          {statusTabs.map((t) => {
            const active = statusFilter === t.key
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusFilter(t.key)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  active ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {t.label}
                <span
                  className={`min-w-[18px] px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    active ? 'bg-indigo-50 text-indigo-600' : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows..."
            className={scopedDept ? 'flex-1' : 'flex-1 max-w-xs'}
          />
          {/* Category filter is Admin-only. Managers are locked to their department. */}
          {!scopedDept && (
            <div className="w-full md:w-44">
              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option>All categories</option>
                {WORKFLOW_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="animate-fade-in">
          <EmptyState
            icon={IconWorkflows}
            title={
              statusFilter === 'Draft' && counts.draft === 0
                ? 'No drafts yet'
                : workflows.length === 0
                  ? 'No workflows yet'
                  : 'No matching workflows'
            }
            message={
              statusFilter === 'Draft' && counts.draft === 0
                ? 'Workflows you save as draft will appear here so you can finish them later.'
                : workflows.length === 0
                  ? canCreate
                    ? 'No workflows yet. Create your first one to get started.'
                    : 'No workflows have been published yet. Ask an Admin or Manager to create one.'
                  : 'No workflows match your filters.'
            }
            action={
              workflows.length === 0 && canCreate ? (
                <Button icon={IconPlus} onClick={startNewWorkflow}>
                  Create workflow
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <>
          <Table
            columns={columns}
            rows={pageItems}
            rowKey={(w) => w.id}
            onRowDoubleClick={canEdit ? openWorkflow : undefined}
            zebra
            className="animate-fade-in"
          />
          <Pagination totalItems={filtered.length} itemsPerPage={PER_PAGE} currentPage={page} onPageChange={setPage} />
        </>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete workflow"
        message="Permanently delete this workflow and its runs and tasks? This cannot be undone."
        confirmLabel="Delete workflow"
        danger
      />
    </AppShell>
  )
}

export default Workflows
