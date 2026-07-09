import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { FORM_TEMPLATES } from '../lib/formTemplates'
import { IconClose, IconChevronLeft, IconChevronRight, IconSparkles, IconForms } from './icons'

const categoryStyles = {
  'Company-wide': 'bg-sky-50 text-sky-700 ring-sky-600/10',
  HR: 'bg-pink-50 text-pink-700 ring-pink-600/10',
  Finance: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  IT: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  Operations: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  Sales: 'bg-rose-50 text-rose-700 ring-rose-600/10',
  Legal: 'bg-slate-100 text-slate-700 ring-slate-600/10',
}

const SUBTITLES = {
  home: 'How would you like to start?',
  templates: 'Pick a ready-made form, then customize it.',
}

// Chooser that appears when a user clicks "New form". Step 1 shows two boxes —
// "Pre-built template" and "Build with AI". Picking one drills into that path.
// Each final choice routes to the builder (/forms/new) with a query param.
export default function NewFormModal({ open, onClose }) {
  const navigate = useNavigate()
  const [aiAvailable, setAiAvailable] = useState(false)
  const [view, setView] = useState('home') // 'home' | 'templates'

  // Reset to the first step each time the modal is (re)opened. Done as a
  // render-time state adjustment instead of an effect to avoid a re-render pass.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setView('home')
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    api
      .get('/api/forms/ai-status')
      .then((d) => { if (!cancelled) setAiAvailable(!!d.aiConfigured) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      // Esc steps back to the two boxes first, then closes.
      if (view === 'home') onClose()
      else setView('home')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, view])

  if (!open) return null

  const go = (path) => { onClose(); navigate(path) }
  const startBlank = () => go('/forms/new?blank=1')
  const startTemplate = (id) => go(`/forms/new?template=${encodeURIComponent(id)}`)
  const startAI = () => go('/forms/new?ai=1')

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-6"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-[2px] animate-fade-in" />
      <div
        className="relative my-6 w-full max-w-3xl rounded-2xl bg-white shadow-pop animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-6 pt-5 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            {view !== 'home' && (
              <button
                onClick={() => setView('home')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
                aria-label="Back"
              >
                <IconChevronLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-gray-900">Create a new form</h2>
              <p className="mt-0.5 text-xs text-gray-500">{SUBTITLES[view]}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 -mr-1.5 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1 — the two boxes */}
        {view === 'home' && (
          <div className="px-6 py-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                onClick={() => setView('templates')}
                className="group relative rounded-2xl border border-gray-200/80 bg-white p-5 text-left shadow-card transition-all duration-200 hover:-translate-y-px hover:border-indigo-200 hover:shadow-card-hover"
              >
                <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100/70 text-indigo-600 transition group-hover:from-indigo-100 group-hover:to-violet-100">
                  <IconForms className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 group-hover:text-indigo-700">Pre-built template</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-500">
                  Start from a ready-made form like Leave Approval or Purchase Request.
                </p>
                <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-gray-400 transition group-hover:text-indigo-500">
                  {FORM_TEMPLATES.length} templates
                  <IconChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2.5} />
                </p>
              </button>

              <button
                onClick={startAI}
                disabled={!aiAvailable}
                className="group relative rounded-2xl border border-gray-200/80 bg-white p-5 text-left shadow-card transition-all duration-200 hover:-translate-y-px hover:border-indigo-200 hover:shadow-card-hover disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:border-gray-200/80 disabled:hover:shadow-card"
              >
                <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/20">
                  <IconSparkles className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <h3 className="text-base font-semibold text-gray-900 group-hover:text-indigo-700">Build with AI</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-500">
                  Describe the form requirements and AI generates the form fields.
                </p>
                <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-gray-400 transition group-hover:text-indigo-500">
                  {aiAvailable ? 'Powered by your AI provider' : 'AI is not configured'}
                  {aiAvailable && (
                    <IconChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2.5} />
                  )}
                </p>
              </button>
            </div>

            <button
              onClick={startBlank}
              className="mt-5 text-xs font-semibold text-indigo-600 transition hover:text-indigo-700"
            >
              Or start from a blank form
            </button>
          </div>
        )}

        {/* Step 2a — template library */}
        {view === 'templates' && (
          <div className="px-6 py-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">Start from a template</h3>
              <button
                onClick={startBlank}
                className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700"
              >
                Start blank instead
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {FORM_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => startTemplate(t.id)}
                  className="group rounded-xl border border-gray-200/80 bg-white p-3.5 text-left shadow-card transition-all duration-150 hover:-translate-y-px hover:border-indigo-200 hover:shadow-card-hover"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-gray-800 group-hover:text-indigo-700">{t.name}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${categoryStyles[t.category] || 'bg-gray-100 text-gray-600 ring-gray-500/10'}`}>
                      {t.category}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-gray-500">{t.description}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-gray-400">{t.fields.length} fields</p>
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
