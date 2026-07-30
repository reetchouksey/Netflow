// M3 - Phase 2 - Notifications.jsx - Full notifications inbox

import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { notificationsStore } from '../lib/notificationsStore'
import { useNotificationFeed } from '../lib/notificationFeed'
import { Button, Badge, Card, Select, EmptyState, SkeletonRows, Pagination } from '../components/ui'

const PER_PAGE = 10
import { IconBell, IconCheck, IconClose, IconAlert, IconTasks, IconClock } from '../components/icons'

const FILTERS = [
  { value: 'all',    label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read',   label: 'Read' }
]

// Notification type → coordinated { icon, iconColor, iconBg, labelColor }.
// Keyed by `notification.type` so new types can be added here later without
// touching the render code. Icon, chip background and label color always come
// from the SAME entry, so no mismatched combinations are possible.
const NOTIFICATION_STYLES = {
  sla_breach: { icon: IconAlert, iconColor: 'text-red-600 dark:text-red-400',     iconBg: 'bg-red-100 dark:bg-red-500/15',       labelColor: 'text-red-600 dark:text-red-400' },
  escalation: { icon: IconBell,  iconColor: 'text-blue-600 dark:text-blue-400',   iconBg: 'bg-blue-100 dark:bg-blue-500/15',     labelColor: 'text-blue-600 dark:text-blue-400' },
  approval:   { icon: IconCheck, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBg: 'bg-emerald-100 dark:bg-emerald-500/15', labelColor: 'text-emerald-600 dark:text-emerald-400' },
  rejection:  { icon: IconClose, iconColor: 'text-red-600 dark:text-red-400',     iconBg: 'bg-red-100 dark:bg-red-500/15',       labelColor: 'text-red-600 dark:text-red-400' },
  assignment: { icon: IconTasks, iconColor: 'text-blue-600 dark:text-blue-400',   iconBg: 'bg-blue-100 dark:bg-blue-500/15',     labelColor: 'text-blue-600 dark:text-blue-400' },
  reminder:   { icon: IconClock, iconColor: 'text-amber-600 dark:text-amber-400', iconBg: 'bg-amber-100 dark:bg-amber-500/15',   labelColor: 'text-amber-600 dark:text-amber-400' },
}
const DEFAULT_STYLE = { icon: IconBell, iconColor: 'text-gray-500 dark:text-slate-400', iconBg: 'bg-gray-100 dark:bg-white/10', labelColor: 'text-gray-500 dark:text-slate-400' }

// Resolve a notification to its style. SLA-breach alerts currently share the
// backend "escalation" type, so we detect them by title (and also support a
// future dedicated "sla_breach" type) — driven by data, never per-instance.
function resolveNotificationStyle(n) {
  const type = String(n.type || '').toLowerCase()
  const title = String(n.title || '').toLowerCase()
  if (type === 'sla_breach' || title.includes('breach')) return NOTIFICATION_STYLES.sla_breach
  return NOTIFICATION_STYLES[type] || DEFAULT_STYLE
}

function Notifications() {
  const navigate = useNavigate()
  const { items, unreadCount, markRead, markAllRead } = useNotificationFeed()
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

  // Client-side pagination — the notifications cache is already fully loaded.
  const [page, setPage] = useState(1)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to page 1 when the filter changes
  useEffect(() => { setPage(1) }, [filter])
  const pageItems = useMemo(() => filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE), [filtered, page])

  const handleClick = async (n) => {
    if (!n.read) await markRead(n)
    const target = n.to || (n.taskId ? `/tasks/${n.taskId}` : null)
    if (target) navigate(target)
  }

  const handleMarkAll = async () => {
    setBusy(true)
    await markAllRead()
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
          <>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-gray-200 dark:divide-white/10">
              {pageItems.map((n) => {
                const { icon: TypeIcon, iconColor, iconBg, labelColor } = resolveNotificationStyle(n)
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => handleClick(n)}
                      className={`w-full text-left px-5 py-4 flex items-start gap-3.5 transition-colors duration-150 ease-in-out ${
                        n.read
                          ? 'bg-white dark:bg-transparent hover:bg-gray-50 dark:hover:bg-white/5'
                          : 'bg-blue-50/50 dark:bg-blue-500/10 hover:bg-blue-100/60 dark:hover:bg-blue-500/15'
                      }`}
                    >
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>
                        <TypeIcon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0 block">
                        {n.title && (
                          <span className={`block text-[11px] font-semibold uppercase tracking-wider mb-0.5 ${labelColor}`}>
                            {n.title}
                          </span>
                        )}
                        <span className={`block text-sm leading-snug ${n.read ? 'text-gray-600 dark:text-slate-400' : 'text-gray-900 dark:text-slate-100 font-medium'}`}>
                          {n.message}
                        </span>
                        <span className="block text-xs text-gray-400 dark:text-slate-500 mt-1">{n.time}</span>
                      </span>
                      {!n.read && (
                        <span className="w-2 h-2 mt-2 rounded-full bg-blue-500 shrink-0" aria-label="Unread" />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>
          <Pagination totalItems={filtered.length} itemsPerPage={PER_PAGE} currentPage={page} onPageChange={setPage} />
          </>
        )}
      </div>
    </AppShell>
  )
}

export default Notifications
