// components/platform/RowMenu.jsx
// The "⋮" actions menu used by the platform tables. It renders into a portal with
// fixed coordinates because the tables it sits in scroll horizontally and clip
// their overflow, which would cut a normally-positioned dropdown in half.

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MoreVertical } from 'lucide-react'

const MENU_WIDTH = 216
// Only used to decide whether the menu should open upwards, so it errs on the
// tall side — the organization menu now runs to eight entries.
const ESTIMATED_HEIGHT = 330

export default function RowMenu({ label, items }) {
  const buttonRef = useRef(null)
  const [coords, setCoords] = useState(null)
  const open = coords !== null

  useEffect(() => {
    if (!open) return
    const close = () => setCoords(null)
    // Any scroll or resize invalidates the anchor position, so dismiss instead
    // of leaving the menu floating away from its row.
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    const onKey = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    if (open) {
      setCoords(null)
      return
    }
    const rect = buttonRef.current.getBoundingClientRect()
    const flipUp = rect.bottom + ESTIMATED_HEIGHT > window.innerHeight
    setCoords({
      right: Math.max(8, window.innerWidth - rect.right),
      ...(flipUp
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
          open
            ? 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-white'
            : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-white/10'
        }`}
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open && createPortal(
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCoords(null)} />
          <div
            role="menu"
            style={{ ...coords, width: MENU_WIDTH }}
            className="fixed z-50 py-1.5 bg-white dark:bg-[#111a2e] border border-gray-200/80 dark:border-white/10 rounded-[14px] shadow-pop animate-scale-in"
          >
            {items.map((item, i) => item.separator ? (
              <div key={`sep-${i}`} className="my-1.5 border-t border-gray-100 dark:border-white/10" />
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => { setCoords(null); item.onClick() }}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium text-left transition ${
                  item.danger
                    ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                    : 'text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-white/5'
                }`}
              >
                {item.icon && <item.icon className="w-4 h-4 shrink-0 opacity-70" />}
                {item.label}
              </button>
            ))}
          </div>
        </>,
        document.body
      )}
    </>
  )
}
