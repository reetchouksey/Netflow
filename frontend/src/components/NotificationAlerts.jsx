// NotificationAlerts.jsx
// Bridges the notifications store's "new notification" events to on-screen
// toasts, so a fresh notification pops up on ANY page for ANY role.
//
// Real-time strategy: the app has no WebSocket/SSE layer, so this rides on the
// notifications store's existing 30s polling (see lib/notificationsStore.js).
// The store fires onNew() for unread notifications that appear between polls;
// we turn each into a clickable toast. Moving to true push later would only
// require the store to call emitNew() on a socket message — this file stays as-is.
//
// Polling itself is driven by useNotifications() (used by the always-mounted
// header bell), so this component only needs to listen for arrivals.

import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { notificationsStore } from '../lib/notificationsStore'
import { toast } from './ui'

// Strip the internal "— Approval Required" suffix some titles carry.
const clean = (s) => (s || '').replace(/\s*—\s*Approval Required\s*$/i, '').trim()

export default function NotificationAlerts() {
  const navigate = useNavigate()

  useEffect(() => {
    // Returns the unsubscribe fn from the store.
    return notificationsStore.onNew((n) => {
      toast.notify({
        title: clean(n.title) || 'New notification',
        message: n.message,
        // Clicking takes the user to the related task, else the inbox.
        onClick: () => navigate(n.taskId ? `/tasks/${n.taskId}` : '/notifications'),
      })
    })
  }, [navigate])

  return null
}
