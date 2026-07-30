// M3 - Phase 2 - NotificationsBell.jsx
// Reads the shared notification feed (task notifications from the API, plus
// tenant alerts for the platform tier), so its unread count always matches the
// sidebar badge and the inbox page.

import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotificationFeed } from '../lib/notificationFeed'

function NotificationsBell() {
  const navigate = useNavigate()
  const { items, unreadCount, markRead, markAllRead } = useNotificationFeed()
  const [open, setOpen] = useState(false)
  const [marking, setMarking] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const onNotificationClick = async (n) => {
    if (!n.read) await markRead(n)
    // Platform alerts point at the tenant screen that fixes them; task alerts
    // open the task.
    const target = n.to || (n.taskId ? `/tasks/${n.taskId}` : null)
    if (target) {
      setOpen(false)
      navigate(target)
    }
  }

  const onMarkAll = async () => {
    setMarking(true)
    await markAllRead()
    setMarking(false)
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        className={`relative w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 dark:text-slate-300 transition ${
          open ? 'bg-gray-100 dark:bg-white/10' : 'hover:bg-gray-100 dark:hover:bg-white/10'
        }`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.4-1.4A2 2 0 0118 14.17V11a6 6 0 10-12 0v3.17a2 2 0 01-.6 1.43L4 17h5m6 0a3 3 0 11-6 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} unread notifications`}
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#0F172A]"
          >
            <span className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-60" />
            <span className="relative">{unreadCount > 99 ? '99+' : unreadCount}</span>
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[26rem] max-w-[90vw] bg-white dark:bg-[#1e293b] border border-gray-200 dark:border-white/10 rounded-2xl shadow-pop z-40 overflow-hidden animate-scale-in">
          <div className="px-4 py-3 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800 dark:text-slate-100">All notifications</h3>
            {unreadCount > 0 ? (
              <span className="text-xs font-medium text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-md">
                {unreadCount} unread
              </span>
            ) : (
              <span className="text-xs font-medium text-gray-400 dark:text-slate-500">All caught up</span>
            )}
          </div>

          <ul className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-gray-400 dark:text-slate-500">
                You have no notifications.
              </li>
            ) : (
              items.map((n) => (
                <li
                  key={n.id}
                  onClick={() => onNotificationClick(n)}
                  className={`flex items-start gap-3 px-4 py-3 border-b border-gray-100 dark:border-white/5 last:border-b-0 cursor-pointer transition ${
                    n.read ? 'bg-white dark:bg-transparent hover:bg-gray-50 dark:hover:bg-white/5' : 'bg-blue-50/50 dark:bg-blue-500/10 hover:bg-blue-50 dark:hover:bg-blue-500/15'
                  }`}
                >
                  <span className={`w-7 h-7 rounded-full shrink-0 mt-0.5 ${n.dotColor}`} />
                  <div className="flex-1 min-w-0">
                    {n.title && (
                      <p className={`text-xs font-semibold uppercase tracking-wide ${n.read ? 'text-gray-400 dark:text-slate-500' : 'text-gray-600 dark:text-slate-300'}`}>
                        {n.title}
                      </p>
                    )}
                    <p className={`text-sm leading-snug ${n.read ? 'text-gray-600 dark:text-slate-400' : 'text-gray-800 dark:text-slate-100 font-medium'}`}>
                      {n.message}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{n.time}</p>
                  </div>
                  {!n.read && (
                    <span className="w-2 h-2 mt-2 rounded-full bg-blue-500 shrink-0" />
                  )}
                </li>
              ))
            )}
          </ul>

          {items.length > 0 && (
            <div className="px-4 py-2 border-t border-gray-100 dark:border-white/10 flex items-center justify-between bg-gray-50 dark:bg-white/5">
              <button
                onClick={onMarkAll}
                disabled={unreadCount === 0 || marking}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:text-indigo-700 disabled:text-gray-300 dark:disabled:text-slate-600 disabled:cursor-not-allowed transition"
              >
                {marking ? 'Marking...' : 'Mark all as read'}
              </button>
              <button
                onClick={() => { setOpen(false); navigate('/notifications') }}
                className="text-xs font-medium text-gray-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition"
              >
                View all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default NotificationsBell
