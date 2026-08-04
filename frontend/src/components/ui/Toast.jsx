import React, { useSyncExternalStore } from 'react'
import { IconCheck, IconAlert, IconClose, IconBell } from '../icons'

// Tiny imperative toast store — call toast.success('Saved') from anywhere.
// <Toaster /> (mounted once in AppShell) renders the stack. Toasts stack
// vertically (newest at the bottom), so multiple arrivals never overlap.

let items = []
const listeners = new Set()
const emit = () => { for (const l of listeners) l() }
let seq = 0

// `opts` may carry { title, onClick } for richer (e.g. notification) toasts.
const push = (type, message, ttl = 3200, opts = {}) => {
  const id = ++seq
  items = [...items, { id, type, message, ...opts }]
  emit()
  if (ttl) setTimeout(() => dismiss(id), ttl)
  return id
}

const dismiss = (id) => {
  items = items.filter((t) => t.id !== id)
  emit()
}

export const toast = {
  success: (m, ttl) => push('success', m, ttl),
  error: (m, ttl) => push('error', m, ttl ?? 4500),
  info: (m, ttl) => push('info', m, ttl),
  // Rich notification toast: optional bold title + clickable body (navigates).
  notify: ({ title, message, onClick, ttl = 6000 }) => push('bell', message, ttl, { title, onClick }),
  dismiss,
}

const TONES = {
  success: { ring: 'ring-emerald-600/10', chip: 'bg-emerald-50 text-emerald-600', icon: IconCheck },
  error: { ring: 'ring-red-600/10', chip: 'bg-red-50 text-red-600', icon: IconAlert },
  info: { ring: 'ring-indigo-600/10', chip: 'bg-indigo-50 text-indigo-600', icon: IconAlert },
  bell: { ring: 'ring-brand-600/10', chip: 'bg-brand-50 text-brand-600', icon: IconBell },
}

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb) },
    () => items,
    () => items
  )
  if (list.length === 0) return null
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
      {list.map((t) => {
        const tone = TONES[t.type] || TONES.info
        const Icon = tone.icon
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl bg-white border border-gray-200/80 shadow-pop ring-1 ${tone.ring} px-4 py-3 animate-slide-up`}
          >
            <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${tone.chip}`}>
              <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
            </span>
            {t.onClick ? (
              // Clickable notification toast — runs the handler, then dismisses.
              <button
                type="button"
                onClick={() => { t.onClick(); dismiss(t.id) }}
                className="flex-1 min-w-0 text-left"
              >
                {t.title && <p className="text-[13px] font-semibold text-gray-800 truncate">{t.title}</p>}
                <p className="text-sm text-gray-600 leading-snug">{t.message}</p>
              </button>
            ) : (
              <div className="flex-1 min-w-0">
                {t.title && <p className="text-[13px] font-semibold text-gray-800 truncate">{t.title}</p>}
                <p className="text-sm text-gray-700 leading-snug">{t.message}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="w-5 h-5 -mr-1 rounded-md flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition shrink-0"
            >
              <IconClose className="w-3 h-3" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
