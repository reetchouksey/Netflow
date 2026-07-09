// M3 - Phase 2 - Notifications.jsx - Full notifications inbox

import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { useNotifications, notificationsStore } from '../lib/notificationsStore'
import { Button, Badge, Card, Select, EmptyState, SkeletonRows } from '../components/ui'
import { IconBell, IconCheck, IconClose, IconAlert, IconTasks, IconClock } from '../components/icons'

const FILTERS = [
  { value: 'all',    label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read',   label: 'Read' }
]

// Notification type → tinted icon chip.
const TYPE_CHIP = {
  approval:   { icon: IconCheck, chip: 'bg-emerald-50 text-emerald-600' },
  rejection:  { icon: IconClose, chip: 'bg-red-50 text-red-600' },
  escalation: { icon: IconAlert, chip: 'bg-orange-50 text-orange-600' },
  assignment: { icon: IconTasks, chip: 'bg-blue-50 text-blue-600' },
  reminder:   { icon: IconClock, chip: 'bg-amber-50 text-amber-600' }
}
const DEFAULT_CHIP = { icon: IconBell, chip: 'bg-gray-100 text-gray-500' }

function Notifications() {
  const navigate = useNavigate()
  const items = useNotifications()
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(items.length === 0)

  // Cosmetic only: when the cache is empty on mount, join the fetch that
  // useNotifications already kicked off (refresh() dedupes in-flight requests)
  // so we can show a skeleton until it resolves.
  useEffect(() => {
    if (!loading) return
    let cancelled = false
    notificationsStore.refresh()
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    if (filter === 'unread') return items.filter((n) => !n.read)
    if (filter === 'read')   return items.filter((n) => n.read)
    return items
  }, [items, filter])

  const unreadCount = items.filter((n) => !n.read).length

  const handleClick = async (n) => {
    if (!n.read) await notificationsStore.markRead(n.id).catch(() => {})
    if (n.taskId) navigate(`/tasks/${n.taskId}`)
  }

  const handleMarkAll = async () => {
    setBusy(true)
    await notificationsStore.markAllRead().catch(() => {})
    setBusy(false)
  }

  const subtitle = (
    <span className="flex items-center gap-2">
      <span>{items.length} {items.length === 1 ? 'notification' : 'notifications'}</span>
      {unreadCount > 0 && <Badge tone="brand" dot>{unreadCount} unread</Badge>}
    </span>
  )

  const actions = (
    <>
      <Select
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="w-auto! py-2! text-sm"
        aria-label="Filter notifications"
      >
        {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
      </Select>
      <Button
        variant="secondary"
        size="md"
        icon={IconCheck}
        loading={busy}
        disabled={unreadCount === 0}
        onClick={handleMarkAll}
      >
        Mark all read
      </Button>
    </>
  )

  return (
    <AppShell title="Notifications" subtitle={subtitle} actions={actions}>
      <div className="animate-slide-up">
        {loading && items.length === 0 ? (
          <SkeletonRows rows={6} />
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={IconBell}
              title={filter === 'unread' ? 'No unread notifications' : filter === 'read' ? 'No read notifications' : 'You are all caught up'}
              message={
                filter === 'all'
                  ? 'New activity on your requests and approvals will show up here.'
                  : 'Try switching the filter to see other notifications.'
              }
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-gray-50">
              {filtered.map((n) => {
                const { icon: TypeIcon, chip } = TYPE_CHIP[n.type] || DEFAULT_CHIP
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => handleClick(n)}
                      className={`w-full text-left px-5 py-4 flex items-start gap-3.5 transition-colors ${
                        n.read ? 'bg-white hover:bg-gray-50/80' : 'bg-indigo-50/30 hover:bg-indigo-50/60'
                      }`}
                    >
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${chip}`}>
                        <TypeIcon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0 block">
                        {n.title && (
                          <span className={`block text-[11px] font-semibold uppercase tracking-wider mb-0.5 ${n.read ? 'text-gray-400' : 'text-indigo-600'}`}>
                            {n.title}
                          </span>
                        )}
                        <span className={`block text-sm leading-snug ${n.read ? 'text-gray-600' : 'text-gray-900 font-medium'}`}>
                          {n.message}
                        </span>
                        <span className="block text-xs text-gray-400 mt-1">{n.time}</span>
                      </span>
                      {!n.read && (
                        <span className="w-2 h-2 mt-2 rounded-full bg-indigo-500 shrink-0" aria-label="Unread" />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
      </div>
    </AppShell>
  )
}

export default Notifications
