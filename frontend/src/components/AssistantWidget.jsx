// AssistantWidget.jsx
// Always-available, screen-aware AI help & guide. Opens a chat panel that:
//  - gives contextual tips + suggestions based on the user's current screen,
//  - explains how to do things in the app (create forms, build workflows,
//    approvals, drafts, profile, etc.),
//  - answers questions about the user's own requests/approvals (when an LLM is
//    configured on the server).
// When no LLM is configured it still works as a guided, offline help assistant
// using a built-in knowledge base.

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { useUser } from '../utils/auth'
import { usePermissions, PERMISSIONS } from '../hooks/usePermissions'
import { IconClose } from './icons'
import { toast } from './ui'

function Robot({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 6V3.5" />
      <circle cx="12" cy="2.5" r="1" fill="currentColor" stroke="none" />
      <rect x="4" y="6" width="16" height="12" rx="3" />
      <path d="M2 11v3M22 11v3" />
      <circle cx="9" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <path d="M9.5 15.5h5" />
    </svg>
  )
}

function SendIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 2L11 13" />
      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
    </svg>
  )
}

function MicIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <path d="M12 17v4M8 21h8" />
    </svg>
  )
}

// Browser speech-to-text (Web Speech API). Not all browsers support it.
const SpeechRecognitionCtor =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null

// ---------- screen awareness ---------------------------------------------

// Resolve the current route into a friendly screen name + contextual tip and
// suggested questions. Suggestions are filtered by permission where relevant.
function getScreenInfo(pathname, perms) {
  const p = pathname || '/'
  const canForms = perms.can(PERMISSIONS.CREATE_FORMS)
  const canWf = perms.can(PERMISSIONS.CREATE_WORKFLOWS)

  const match = (test) => (Array.isArray(test) ? test.some((t) => p.startsWith(t)) : p.startsWith(test))

  if (match('/dashboard')) {
    return {
      name: 'Dashboard',
      tip: 'This is your home base. I can explain any tile, or point you to where things live.',
      suggestions: ['What can I do on this dashboard?', 'Where do I see my pending approvals?', 'How do I submit a request?'],
    }
  }
  if (p.startsWith('/tasks/')) {
    return {
      name: 'Request details',
      tip: 'You are viewing a request. I can explain the approval steps, or how to approve, reject or request changes.',
      suggestions: ['How do I approve or reject this?', 'What does "request changes" do?', 'Who is this waiting on?'],
    }
  }
  if (match('/tasks')) {
    return {
      name: 'Requests & Approvals',
      tip: 'The "My requests" tab shows what you submitted; "Assigned to me" shows approvals waiting on you.',
      suggestions: ['Where are my pending requests?', 'How do I approve a request?', "What's the difference between the tabs?"],
    }
  }
  if (match(['/forms/new']) || /\/forms\/[^/]+\/edit/.test(p)) {
    return {
      name: 'Form builder',
      tip: 'Drag fields from the palette, set labels and "required", then Save draft or Publish.',
      suggestions: ['How do I add a field?', 'How do I publish this form?', 'What is a required field?'],
    }
  }
  if (/\/forms\/[^/]+\/fill/.test(p)) {
    return {
      name: 'Fill form',
      tip: 'Complete the fields and Submit. Submitting may start an approval workflow.',
      suggestions: ['What happens after I submit?', 'Why is a field required?'],
    }
  }
  if (match('/forms')) {
    return {
      name: 'Forms',
      tip: canForms ? 'Create a new form, or open one to fill or edit it.' : 'Open a form to fill it in and submit a request.',
      suggestions: canForms
        ? ['How do I create a form?', 'How do I fill a form?', 'What does publishing a form do?']
        : ['How do I fill a form?', 'How do I submit a request?'],
    }
  }
  if (match(['/workflows/new']) || /\/workflows\/[^/]+\/edit/.test(p)) {
    return {
      name: 'Workflow builder',
      tip: 'Drag nodes onto the canvas and connect them. Save as draft anytime; double-click the canvas for fullscreen.',
      suggestions: ['How do I build a workflow?', 'How do I save a draft?', 'How do I connect two nodes?'],
    }
  }
  if (match('/workflows')) {
    return {
      name: 'Workflows',
      tip: canWf ? 'Create workflows, or use the Drafts tab to continue unfinished ones.' : 'Workflows route your requests through approval steps.',
      suggestions: canWf
        ? ['How do I create a workflow?', 'Where are my drafts?', 'How do I edit a workflow?']
        : ['What is a workflow?'],
    }
  }
  if (match('/analytics')) {
    return {
      name: 'Analytics',
      tip: 'See completion time, approval rates and SLA breaches. Use the range selector and Export.',
      suggestions: ['How do I export a report?', 'What is an SLA breach?', 'How do I change the date range?'],
    }
  }
  if (match('/audit-log')) {
    return { name: 'Audit logs', tip: 'A record of key actions across the app.', suggestions: ['What is the audit log?', 'How do I filter the log?'] }
  }
  if (match('/notifications')) {
    return { name: 'Notifications', tip: 'Approvals, escalations and updates land here.', suggestions: ['How do I mark all as read?', 'Why did I get this notification?'] }
  }
  if (match('/profile')) {
    return {
      name: 'Profile & Settings',
      tip: 'Edit your name, designation, phone and photo, or set Out-of-office.',
      suggestions: ['How do I edit my profile?', 'How do I set out-of-office?', 'How do I change my photo?'],
    }
  }
  if (match('/admin')) {
    return {
      name: 'User Management',
      tip: 'Invite users, assign roles and departments, and manage accounts.',
      suggestions: ['How do I invite a user?', 'How do I change someone\'s role?'],
    }
  }
  if (match('/approval-routing')) {
    return { name: 'Approval Routing', tip: 'Preview who a request would route to.', suggestions: ['How does approval routing work?'] }
  }
  return {
    name: 'NetFlow',
    tip: 'Ask me how to do anything in NetFlow, or about your requests.',
    suggestions: ['How do I create a form?', 'How do I submit a request?', 'Where are my approvals?'],
  }
}

// ---------- offline help knowledge base ----------------------------------
// Used when no LLM is configured so the assistant is still genuinely helpful.
// Each topic matches on keywords and returns a short answer + optional action.

const HELP_TOPICS = [
  {
    keys: ['create form', 'new form', 'make form', 'add form', 'build form'],
    answer:
      'To create a form:\n1. Open Forms in the sidebar.\n2. Click "New form".\n3. Pick a template or start blank.\n4. Drag fields in, set each label and whether it is required.\n5. Click Save draft, or Publish to make it usable.',
    action: { label: 'Go to Forms', to: '/forms', perm: PERMISSIONS.CREATE_FORMS },
  },
  {
    keys: ['fill form', 'submit form', 'submit a request', 'raise request', 'apply for', 'request leave', 'submit request'],
    answer:
      'To submit a request:\n1. Open Forms.\n2. Choose the relevant form and click Fill.\n3. Complete the fields and Submit.\nSubmitting starts the approval workflow if one is linked.',
    action: { label: 'Go to Forms', to: '/forms' },
  },
  {
    keys: ['create workflow', 'new workflow', 'build workflow', 'make workflow'],
    answer:
      'To build a workflow:\n1. Open Workflows → "New workflow".\n2. Step 1: pick a template or start from scratch.\n3. Step 2: drag nodes (Approval, Condition, Notify, etc.) and connect them by dragging from a node\'s bottom dot.\n4. Step 3: set the name, category, linked form and access.\n5. Step 4: review, then Publish (or Save as draft anytime).\nTip: double-click the canvas for fullscreen.',
    action: { label: 'New workflow', to: '/workflows/new', perm: PERMISSIONS.CREATE_WORKFLOWS },
  },
  {
    keys: ['draft', 'save draft', 'find draft', 'where are my draft'],
    answer:
      'Use "Save as draft" in the workflow builder to keep your progress. Saved drafts appear under the Drafts tab on the Workflows page — click Continue on a draft to finish it.',
    action: { label: 'Go to Workflows', to: '/workflows', perm: PERMISSIONS.VIEW_WORKFLOWS },
  },
  {
    keys: ['approve', 'reject', 'request changes', 'approval', 'pending approval'],
    answer:
      'Approvals live on the Requests page under "Assigned to me". Open a request and use Approve, Reject or Request changes. Some steps ask for a comment or signature.',
    action: { label: 'Go to Requests', to: '/tasks' },
  },
  {
    keys: ['my request', 'where is my', 'track request', 'status of my'],
    answer:
      'Open the Requests page and stay on the "My requests" tab to see everything you submitted, with its current status and who it is waiting on.',
    action: { label: 'Go to Requests', to: '/tasks' },
  },
  {
    keys: ['edit profile', 'change photo', 'update profile', 'my profile', 'phone', 'designation'],
    answer:
      'Open Profile & Settings, then click "Edit profile" to update your name, designation, phone and photo. Your role and department are managed by an admin.',
    action: { label: 'Go to Profile', to: '/profile' },
  },
  {
    keys: ['out of office', 'ooo', 'away', 'delegate', 'vacation'],
    answer:
      'On your Profile page, turn on "Out of office" and pick a delegate. While it is on, approvals routed to you go to your delegate instead.',
    action: { label: 'Go to Profile', to: '/profile' },
  },
  {
    keys: ['analytics', 'report', 'export', 'sla'],
    answer:
      'The Analytics page shows completion time, approval rates, SLA breaches and department KPIs. Use the range selector at the top and the Export button for CSV, Excel or PDF.',
    action: { label: 'Go to Analytics', to: '/analytics', perm: PERMISSIONS.VIEW_ANALYTICS },
  },
  {
    keys: ['invite user', 'add user', 'new user', 'manage user', 'change role', 'assign role'],
    answer:
      'Admins manage people on the User Management page: click "Invite user" to add someone, or edit a row to change their role, department or manager.',
    action: { label: 'Go to User Management', to: '/admin', perm: PERMISSIONS.MANAGE_USERS },
  },
  {
    keys: ['notification', 'mark read', 'bell'],
    answer:
      'Notifications appear under the bell in the top bar and on the Notifications page, where you can mark them all as read.',
    action: { label: 'Go to Notifications', to: '/notifications' },
  },
  {
    keys: ['role', 'permission', 'what can i', 'access'],
    answer:
      'What you can do depends on your role. Employees manage their own requests, forms and profile. Managers also build workflows, approve tasks and view analytics. Admins additionally manage users, roles and settings.',
  },
]

function answerLocally(question, { screen, perms }) {
  const q = String(question).toLowerCase()
  for (const topic of HELP_TOPICS) {
    if (topic.keys.some((k) => q.includes(k))) {
      const action = topic.action && (!topic.action.perm || perms.can(topic.action.perm)) ? topic.action : null
      return { content: topic.answer, action }
    }
  }
  return {
    content: `I can guide you through NetFlow. You're on the ${screen.name} screen — ${screen.tip}\n\nTry asking things like "How do I create a form?", "How do I submit a request?" or "Where are my approvals?"`,
    action: null,
  }
}

// ---------- chat UI ------------------------------------------------------

function Bubble({ role, error, children }) {
  const isUser = role === 'user'
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
          isUser
            ? 'rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/20'
            : error
              ? 'rounded-bl-md border border-red-100 bg-red-50 text-red-700'
              : 'rounded-bl-md bg-gray-100 text-gray-700'
        }`}
      >
        {children}
      </div>
    </div>
  )
}

function Typing() {
  return (
    <span className="inline-flex items-center gap-1 py-0.5">
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.3s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400 [animation-delay:-0.15s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400" />
    </span>
  )
}

export default function AssistantWidget() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useUser()
  const perms = usePermissions()

  const [aiConfigured, setAiConfigured] = useState(false)
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const scrollRef = useRef(null)
  const inputRef = useRef(null)
  const recognitionRef = useRef(null)
  const dragAreaRef = useRef(null)  // full-viewport bounds for the draggable FAB
  const draggedRef = useRef(false)  // distinguishes a drag from a click
  const speechSupported = !!SpeechRecognitionCtor

  const screen = useMemo(() => getScreenInfo(location.pathname, perms), [location.pathname, perms])

  useEffect(() => {
    let cancelled = false
    api.get('/api/assistant/status')
      .then((d) => { if (!cancelled) setAiConfigured(!!d.aiConfigured) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!open) return
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
    inputRef.current?.focus()
  }, [open, messages, busy])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Allow other parts of the app (e.g. Help & Support → "Live Chat") to open
  // this assistant panel via a global event.
  useEffect(() => {
    const openAssistant = () => setOpen(true)
    window.addEventListener('netflow:assistant-open', openAssistant)
    return () => window.removeEventListener('netflow:assistant-open', openAssistant)
  }, [])

  // Stop listening when the panel closes, and clean up on unmount.
  useEffect(() => {
    if (!open && recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
    }
  }, [open])
  useEffect(() => () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
    }
  }, [])

  // Voice input: transcribe speech into the input box in real time.
  const toggleMic = () => {
    if (!speechSupported) {
      toast.error('Voice input is not supported in this browser. Try Chrome or Edge.')
      return
    }
    if (listening) {
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      return
    }
    const rec = new SpeechRecognitionCtor()
    rec.lang = 'en-US'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i += 1) text += e.results[i][0].transcript
      setInput(text)
    }
    rec.onerror = (e) => {
      setListening(false)
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        toast.error('Microphone access is blocked. Allow it in your browser to use voice input.')
      } else if (e.error !== 'aborted' && e.error !== 'no-speech') {
        toast.error('Voice input error. Please try again.')
      }
    }
    rec.onend = () => { setListening(false); recognitionRef.current = null }
    recognitionRef.current = rec
    setListening(true)
    try { rec.start() } catch { setListening(false) }
    inputRef.current?.focus()
  }

  const stopListening = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
    }
  }

  // Only show for signed-in users (the shell already gates this, but be safe).
  if (!user) return null

  const goTo = (to) => { setOpen(false); navigate(to) }

  const ask = async (text) => {
    const q = String(text || '').trim()
    if (!q || busy) return
    stopListening()
    const next = [...messages, { role: 'user', content: q }]
    setMessages(next)
    setInput('')

    // No LLM configured → answer from the built-in guide instantly.
    if (!aiConfigured) {
      const local = answerLocally(q, { screen, perms })
      setMessages((prev) => [...prev, { role: 'assistant', content: local.content, action: local.action }])
      return
    }

    setBusy(true)
    try {
      const history = next.slice(-6)
      const d = await api.post('/api/assistant/ask', {
        message: q,
        history,
        screen: `${screen.name} (${location.pathname})`,
      })
      setMessages((prev) => [...prev, { role: 'assistant', content: d.answer || "I couldn't find an answer." }])
    } catch (err) {
      // Fall back to the offline guide if the AI service is unavailable.
      if (err?.code === 'AI_NOT_CONFIGURED' || err?.code === 'AI_ERROR') {
        const local = answerLocally(q, { screen, perms })
        setMessages((prev) => [...prev, { role: 'assistant', content: local.content, action: local.action }])
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', content: err?.message || 'Something went wrong. Please try again.', error: true }])
      }
    } finally {
      setBusy(false)
    }
  }

  const showIntro = messages.length === 0

  return (
    <>
      {/* Full-viewport, click-through layer that bounds the draggable button. */}
      <div ref={dragAreaRef} className="pointer-events-none fixed inset-0 z-40">
        <motion.button
          type="button"
          drag
          dragConstraints={dragAreaRef}
          dragElastic={0.04}
          dragMomentum={false}
          whileDrag={{ scale: 1.08 }}
          onDragStart={() => { draggedRef.current = true }}
          onClick={() => {
            // Ignore the click synthesized at the end of a drag gesture.
            if (draggedRef.current) { draggedRef.current = false; return }
            setOpen((v) => !v)
          }}
          aria-label={open ? 'Close assistant' : 'Open help & assistant'}
          title="Help & AI assistant"
          className="pointer-events-auto absolute bottom-5 right-5 flex h-14 w-14 cursor-grab items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30 transition-shadow duration-150 hover:shadow-xl hover:shadow-indigo-600/40 active:cursor-grabbing"
        >
          {open ? <IconClose className="h-6 w-6" /> : <Robot className="h-7 w-7" />}
        </motion.button>
      </div>

      {open && (
        <div className="fixed bottom-24 right-5 z-40 flex h-[34rem] max-h-[calc(100vh-7rem)] w-[23rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-pop animate-scale-in">
          <div className="flex items-center gap-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/20">
              <Robot className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight tracking-tight">NetFlow Assistant</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-indigo-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Help &amp; guidance · {screen.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-indigo-100 transition hover:bg-white/15 hover:text-white"
            >
              <IconClose className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-gray-50/80 px-3.5 py-3.5">
            {showIntro && (
              <>
                <Bubble role="assistant">
                  {`Hi ${user?.name?.split(' ')[0] || 'there'}! I'm your NetFlow guide. You're on the ${screen.name} screen.\n${screen.tip}`}
                </Bubble>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {screen.suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => ask(s)}
                      className="rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-[11px] font-semibold text-indigo-600 shadow-card transition hover:border-indigo-200 hover:bg-indigo-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}

            {messages.map((m, i) => (
              <div key={i} className="space-y-2">
                <Bubble role={m.role} error={m.error}>{m.content}</Bubble>
                {m.action && (
                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => goTo(m.action.to)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:from-indigo-700 hover:to-violet-700"
                    >
                      {m.action.label}
                    </button>
                  </div>
                )}
              </div>
            ))}

            {busy && <Bubble role="assistant"><Typing /></Bubble>}
          </div>

          <div className="border-t border-gray-100 bg-white p-2.5">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input) } }}
                placeholder={listening ? 'Listening… speak now' : 'Ask, or tap the mic to speak…'}
                className={`max-h-28 flex-1 resize-none rounded-xl border bg-white px-3.5 py-2.5 text-sm text-gray-800 placeholder-gray-400 transition focus:outline-none focus:ring-2 ${
                  listening
                    ? 'border-red-200 focus:border-red-300 focus:ring-red-200'
                    : 'border-gray-200 focus:border-indigo-300 focus:ring-indigo-300'
                }`}
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  title={listening ? 'Stop listening' : 'Speak your request'}
                  className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 ${
                    listening
                      ? 'border-red-200 bg-red-50 text-red-600'
                      : 'border-gray-200 bg-white text-gray-500 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600'
                  }`}
                >
                  {listening && <span className="absolute inset-0 rounded-xl bg-red-400/30 animate-ping" />}
                  <MicIcon className="relative h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => ask(input)}
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/20 transition-all duration-150 hover:from-indigo-700 hover:to-violet-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                <SendIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[10px] text-gray-400">
              {listening
                ? 'Listening… tap the mic again to stop, then send.'
                : speechSupported
                  ? 'Type or tap the mic to speak your request.'
                  : aiConfigured
                    ? 'I guide you through the app and answer questions about your own requests.'
                    : 'Guided help for using NetFlow, tailored to your current screen.'}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
