// lib/notificationFeed.js
// One notification surface for the whole app. Everyone gets their own task
// notifications from the API; the Platform Super Admin additionally gets the
// tenant-level alerts derived in platformNotifications, because that tier is
// answerable for lapsed subscriptions and exhausted plans rather than for tasks.
// The bell, the sidebar badge and the inbox page all read from here so a new
// alert lights up all three at once.

import { useMemo } from 'react'
import { useUser } from '../utils/auth'
import { isPlatformAdmin } from '../config/rbac'
import { notificationsStore, useNotifications } from './notificationsStore'
import { platformNotifications, usePlatformNotifications } from './platformNotifications'

export function useNotificationFeed() {
  const user = useUser()
  // Both sources are subscribed unconditionally to keep the hook order stable;
  // only the merge depends on the tier.
  const own = useNotifications()
  const platform = usePlatformNotifications()
  const includePlatform = isPlatformAdmin(user)

  // Platform alerts lead: they're sorted by how much they cost to ignore.
  const items = useMemo(
    () => (includePlatform ? [...platform, ...own] : own),
    [includePlatform, platform, own]
  )

  const unreadCount = items.reduce((acc, n) => acc + (n.read ? 0 : 1), 0)

  const markRead = async (notification) => {
    if (notification.source === 'platform') {
      platformNotifications.markRead(notification.id)
      return
    }
    await notificationsStore.markRead(notification.id).catch(() => {})
  }

  const markAllRead = async () => {
    if (includePlatform) platformNotifications.markAllRead()
    if (own.some((n) => !n.read)) await notificationsStore.markAllRead().catch(() => {})
  }

  return { items, unreadCount, markRead, markAllRead }
}
