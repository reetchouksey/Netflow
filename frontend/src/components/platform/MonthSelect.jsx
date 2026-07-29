// components/platform/MonthSelect.jsx
// Month picker for the revenue chart. A native <select> decides for itself which
// way to open and will happily throw a long list up over the top of the page, so
// this renders its own panel that always drops below the trigger, shrinking and
// scrolling to fit rather than flipping.

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

const ROW_HEIGHT = 34
const GAP = 6
const VIEWPORT_MARGIN = 12
// Below this there isn't enough room to show anything useful, so the panel is
// nudged up just far enough to stay on screen.
const MIN_HEIGHT = 120

export default function MonthSelect({ value, options, onChange, label }) {
  const buttonRef = useRef(null)
  const [coords, setCoords] = useState(null)
  const open = coords !== null
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const close = () => setCoords(null)
    // Scrolling or resizing moves the trigger away from the panel's fixed
    // coordinates, so dismiss rather than leave it stranded.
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
    const width = Math.max(rect.width, 140)
    const contentHeight = options.length * ROW_HEIGHT + 8
    const spaceBelow = window.innerHeight - rect.bottom - GAP - VIEWPORT_MARGIN
    const maxHeight = Math.max(MIN_HEIGHT, Math.min(contentHeight, spaceBelow))

    setCoords({
      // Opens downward, then clamped so a tall list can never run off-screen.
      top: Math.min(rect.bottom + GAP, window.innerHeight - maxHeight - VIEWPORT_MARGIN),
      left: Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN),
      width,
      maxHeight,
    })
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
        className={`inline-flex items-center gap-1.5 text-[11px] font-medium border rounded-lg pl-2 pr-1.5 py-1 transition ${
          open
            ? 'border-brand-400 bg-white dark:bg-white/10 text-gray-800 dark:text-white ring-4 ring-brand-500/15'
            : 'border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-600 dark:text-slate-300 hover:border-gray-300 dark:hover:border-white/20'
        }`}
      >
        {selected?.label || 'Select'}
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && createPortal(
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCoords(null)} />
          <div
            role="listbox"
            aria-label={label}
            style={{ top: coords.top, left: coords.left, width: coords.width, maxHeight: coords.maxHeight }}
            className="fixed z-50 py-1 overflow-y-auto bg-white dark:bg-[#111a2e] border border-gray-200/80 dark:border-white/10 rounded-[12px] shadow-pop animate-scale-in"
          >
            {options.map((o) => {
              const active = o.value === value
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => { setCoords(null); onChange(o.value) }}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-[12px] font-medium text-left transition ${
                    active
                      ? 'text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/10'
                      : 'text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
                >
                  {o.label}
                  {active && <Check className="w-3.5 h-3.5 ml-auto shrink-0" strokeWidth={2.6} />}
                </button>
              )
            })}
          </div>
        </>,
        document.body
      )}
    </>
  )
}
