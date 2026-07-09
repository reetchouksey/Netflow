// M3 - Phase 2 - TaskInbox.jsx - Live tasks from GET /api/tasks/my-tasks

import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { useTasks, tasksStore, TASK_FILTERS } from '../lib/tasksStore'
import { useUser } from '../utils/auth'
import { Button, Badge, Select, Card, EmptyState, SkeletonRows } from '../components/ui'
import { IconClock, IconInbox, IconChevronRight } from '../components/icons'

const formatTimeLeft = (minutes) => {
  if (minutes < 0) return null
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))}m left`
  const hours = minutes / 60
  if (hours < 24) return `${Math.round(hours)}h left`
  return `${Math.round(hours / 24)}d left`
}

const slaMeta = (task) => {
  if (task.slaBreached || task.dueInMinutes < 0) {
    return { label: 'SLA breached', tone: 'red' }
  }
  if (task.dueInMinutes < 6 * 60) {
    return { label: formatTimeLeft(task.dueInMinutes), tone: 'amber' }
  }
  return { label: formatTimeLeft(task.dueInMinutes), tone: 'green' }
}

const statusMeta = (status) => {
  switch (status) {
    case 'Approved':
      return { label: 'Approved', tone: 'green' }
    case 'Rejected':
      return { label: 'Rejected', tone: 'red' }
    case 'Escalated':
      return { label: 'Escalated', tone: 'amber' }
    default:
      return { label: 'Pending your approval', tone: 'gray' }
  }
}

function TaskRow({ task, onOpen, onApprove, onReject, busy, canAct, showApprover }) {
  const sla = slaMeta(task)
  const status = statusMeta(task.status)
  const isResolved = task.status !== 'Pending'

  return (
    <div
      onClick={() => onOpen(task.id)}
      className="group flex items-start gap-4 px-5 py-4 hover:bg-indigo-50/30 transition-colors cursor-pointer"
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ring-2 ring-white shadow-sm ${task.avatarColor}`}>
        {task.initials}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">
          {task.title}
          <span className="text-gray-400 font-normal"> · {task.detail}</span>
        </p>
        <p className="text-xs text-gray-500 mt-0.5">
          {`From ${task.requester || 'Unknown'} · ${task.workflow}`}
          {showApprover && task.approver ? (
            <span className="text-gray-400"> · with {task.approver}</span>
          ) : null}
        </p>

        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {sla.label && (
            <Badge tone={sla.tone}>
              <IconClock className="w-3 h-3" />
              {sla.label}
            </Badge>
          )}
          <Badge tone={status.tone} dot>
            {showApprover && task.status === 'Pending' ? 'Awaiting approval' : status.label}
          </Badge>
        </div>
      </div>

      {canAct ? (
        <div
          className="flex flex-col sm:flex-row gap-1.5 shrink-0 self-center"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="success"
            size="sm"
            disabled={isResolved || !!busy}
            loading={busy === 'approve'}
            onClick={() => onApprove(task.id)}
          >
            Approve
          </Button>
          <Button
            variant="dangerGhost"
            size="sm"
            disabled={isResolved || !!busy}
            loading={busy === 'reject'}
            onClick={() => onReject(task.id)}
          >
            Reject
          </Button>
        </div>
      ) : (
        <span className="shrink-0 self-center inline-flex items-center gap-1 text-xs font-medium text-gray-400 group-hover:text-indigo-600 transition-colors">
          View
          <IconChevronRight className="w-3.5 h-3.5" />
        </span>
      )}
    </div>
  )
}

function TaskInbox() {
  const navigate = useNavigate()
  const tasks = useTasks()
  const me = useUser()
  const meId = me?._id ? String(me._id) : null

  // Everyone — including managers/approvers — lands on their own requests
  // first. The "Assigned to me" approval queue is one click away.
  const [scope, setScope] = useState('submitted')
  const [filter, setFilter] = useState('All tasks')
  const [busyMap, setBusyMap] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    tasksStore.refresh().catch((e) => setError(e.message)).finally(() => setLoading(false))
  }, [])

  const openTask = (id) => navigate(`/tasks/${id}`)

  const handleAction = async (id, action) => {
    setBusyMap((m) => ({ ...m, [id]: action }))
    setError('')
    try {
      if (action === 'approve') await tasksStore.approve(id)
      else await tasksStore.reject(id)
      await tasksStore.refresh()
    } catch (err) {
      setError(err.message || 'Action failed')
    } finally {
      setBusyMap((m) => {
        const next = { ...m }
        delete next[id]
        return next
      })
    }
  }

  // Scope first (assigned to me vs submitted by me), then the status filter.
  const scoped = useMemo(() => {
    if (!meId) return tasks
    const list = tasks.filter((t) =>
      scope === 'assigned'
        ? String(t.assignedToId) === meId
        : String(t.submittedById) === meId
    )
    // Employees' "My requests" are ordered by submission date/time, newest first.
    if (scope === 'submitted') {
      return [...list].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      )
    }
    return list
  }, [tasks, scope, meId])

  const filtered = useMemo(() => {
    switch (filter) {
      case 'Pending':      return scoped.filter((t) => t.status === 'Pending')
      case 'SLA breached': return scoped.filter((t) => t.slaBreached || t.status === 'Escalated' || t.dueInMinutes < 0)
      case 'Approved':     return scoped.filter((t) => t.status === 'Approved')
      case 'Rejected':     return scoped.filter((t) => t.status === 'Rejected')
      default:             return scoped
    }
  }, [scoped, filter])

  // Group the visible tasks by department, departments sorted alphabetically,
  // and within each department by submission date/time (newest first).
  const groups = useMemo(() => {
    const byDept = new Map()
    for (const t of filtered) {
      const dept = t.department || 'General'
      if (!byDept.has(dept)) byDept.set(dept, [])
      byDept.get(dept).push(t)
    }
    return [...byDept.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([department, items]) => ({
        department,
        items: [...items].sort(
          (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        )
      }))
  }, [filtered])

  const tabs = [
    { key: 'submitted', label: 'My requests' },
    { key: 'assigned', label: 'Assigned to me' }
  ]

  // "My requests" tab shows things you submitted (requests); "Assigned to me"
  // shows approvals routed to you (tasks). Title + counts follow the active tab.
  const onRequests = scope === 'submitted'
  const itemNoun = onRequests ? 'request' : 'task'

  const actions = (
    <>
      <div className="inline-flex items-center rounded-xl bg-gray-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setScope(t.key)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 ${
              scope === t.key
                ? 'bg-white text-gray-900 shadow-card'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="w-36">
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="text-xs">
          {TASK_FILTERS.map((f) => <option key={f}>{f}</option>)}
        </Select>
      </div>
      <Button variant="secondary" size="sm" onClick={() => tasksStore.refresh()} title="Refresh">
        Refresh
      </Button>
    </>
  )

  return (
    <AppShell
      title={onRequests ? 'My requests' : 'Task inbox'}
      subtitle={`${filtered.length} ${filtered.length === 1 ? itemNoun : itemNoun + 's'} shown`}
      actions={actions}
    >
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 animate-fade-in">
          {error}
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <SkeletonRows rows={6} />
      ) : filtered.length === 0 ? (
        <Card className="animate-fade-in">
          <EmptyState
            icon={IconInbox}
            title={scope === 'submitted' ? 'No requests yet' : 'Nothing here'}
            message={
              scope === 'submitted'
                ? 'You have not submitted any requests yet. Fill a form to get started.'
                : 'Nothing assigned to you matches this filter.'
            }
            action={
              filter !== 'All tasks' ? (
                <Button variant="secondary" size="sm" onClick={() => setFilter('All tasks')}>
                  Show all
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="space-y-6 animate-fade-in">
          {groups.map((group) => (
            <div key={group.department}>
              <div className="flex items-center gap-2 mb-2.5 px-1">
                <h2 className="text-xs font-bold tracking-widest text-gray-500 uppercase">
                  {group.department}
                </h2>
                <Badge tone="gray">{group.items.length}</Badge>
                <div className="flex-1 h-px bg-gray-200/70" />
              </div>
              <Card className="divide-y divide-gray-100 overflow-hidden">
                {group.items.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onOpen={openTask}
                    onApprove={(id) => handleAction(id, 'approve')}
                    onReject={(id) => handleAction(id, 'reject')}
                    busy={busyMap[task.id]}
                    canAct={scope === 'assigned' && String(task.assignedToId) === meId}
                    showApprover={scope === 'submitted'}
                  />
                ))}
              </Card>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  )
}

export default TaskInbox
