// HelpSupport.jsx — Help center: searchable FAQ accordion, a support-ticket
// form (mocked submission via lib/ticketStore), a ticket status list, and a
// contact panel. Reuses the app's shared UI primitives.

import { useMemo, useState } from 'react'
import AppShell from '../components/AppShell'
import {
  Card,
  CardHeader,
  Button,
  Badge,
  Field,
  Input,
  Select,
  Textarea,
  SearchInput,
  Table,
  EmptyState,
  toast,
} from '../components/ui'
import { IconChevronDown, IconForms } from '../components/icons'
import { Mail, Phone, Clock, MessageSquare, Paperclip, X } from 'lucide-react'
import { useUser } from '../utils/auth'
import { isPlatformAdmin } from '../config/rbac'
import { ISSUE_TYPES, PRIORITIES, PRIORITY_TONE, ticketStore, useTickets } from '../lib/ticketStore'

// ---------- FAQ content ---------------------------------------------------

const FAQS = [
  {
    category: 'Getting Started',
    q: 'What’s the difference between Draft, Active, and Paused workflow status?',
    a: '• Draft — a workflow you’re still building. It isn’t live and won’t route any requests until you publish it.\n• Active — published and running; new requests flow through its approval steps.\n• Paused — temporarily stopped. It stays configured but won’t accept new requests until you set it back to Active (toggle the status pill on the Workflows page).',
  },
  {
    category: 'Getting Started',
    q: 'How do I change my role or department info?',
    a: 'Open Profile Settings (Account → Profile Settings). You can edit your name, designation, phone and photo yourself. Your role and department are managed by an admin — ask them to update these from Administration → Users.',
  },
  {
    category: 'Workflows',
    q: 'How do I create a workflow?',
    a: 'Navigate to Workflows in the sidebar and click “+ New Workflow”. Give it a name, drag in the nodes you need (Approval, Condition, Notify, etc.) and connect them, assign an approver or role to each approval step, then Publish when ready. You can Save as Draft at any point to finish later.',
  },
  {
    category: 'Workflows',
    q: 'How can I assign workflows to users?',
    a: 'Assignment happens per approval step. Inside the workflow builder, each Approval node lets you pick a specific person or a role. At run time, requests are routed automatically based on those assignments and the org chart. Use Workflow Management → Approval Routing to preview exactly who a request would route to for a given submitter.',
  },
  {
    category: 'Workflows',
    q: 'How can I restore deleted workflows?',
    a: 'Deleting a workflow is permanent — it also removes its runs and tasks, so you’re asked to confirm first. There is no trash/restore state. If something was deleted by mistake, contact support (below) with the workflow name and we’ll help you recover or rebuild it.',
  },
  {
    category: 'Approvals',
    q: 'How do I check if my request breached its SLA?',
    a: 'Open Dashboard → My Tasks (or the Requests page). Each request shows an SLA indicator — “On track”, “At risk”, or “Breached”. Breached items are also highlighted red and surface under “Needs Attention” on your dashboard and in Analytics → SLA breach trend.',
  },
  {
    category: 'Account & Notifications',
    q: 'How do I configure notifications?',
    a: 'Notifications appear under the bell in the top bar and on the Notifications page (Dashboard → Notifications), where you can mark them read or mark all as read. If you’ll be away, set Out of Office on your Profile Settings page to route approvals to a delegate.',
  },
  {
    category: 'Account & Notifications',
    q: 'How does Export CSV work?',
    a: 'Export lives on the Analytics page (Workflow Management → Analytics) via the “Export” button, which offers CSV, Excel and PDF. It exports the data for the currently selected date range — summary KPIs, completion time, approval outcomes, department rates and SLA breaches. The exported figures always match the filters you have applied.',
  },
]

const CATEGORY_ORDER = ['Getting Started', 'Workflows', 'Approvals', 'Account & Notifications']

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-gray-100 dark:border-white/10 last:border-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-lg"
      >
        <span className="flex-1 text-sm font-medium text-gray-800 dark:text-slate-100">{q}</span>
        <IconChevronDown className={`w-4 h-4 text-gray-400 dark:text-slate-500 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <p className="pb-4 pr-6 text-sm text-gray-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{a}</p>
        </div>
      </div>
    </div>
  )
}

function FaqSection() {
  const [query, setQuery] = useState('')

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matches = FAQS.filter((f) => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q))
    return CATEGORY_ORDER
      .map((cat) => ({ cat, items: matches.filter((f) => f.category === cat) }))
      .filter((g) => g.items.length > 0)
  }, [query])

  return (
    <Card>
      <CardHeader title="Frequently asked questions" subtitle="Search or browse common questions about NetFlow" />
      <div className="px-5 pb-5">
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search FAQs..."
          className="mb-2"
        />
        {grouped.length === 0 ? (
          <EmptyState icon={IconForms} title="No matching FAQs" message="Try a different search term, or raise a support ticket below." className="py-8!" />
        ) : (
          grouped.map(({ cat, items }) => (
            <div key={cat} className="mt-4 first:mt-2">
              <p className="text-[11px] font-semibold tracking-wider text-gray-400 dark:text-slate-500 uppercase mb-1">{cat}</p>
              <div>
                {items.map((f) => <FaqItem key={f.q} q={f.q} a={f.a} />)}
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  )
}

// ---------- support ticket ------------------------------------------------

const PRIORITY_ACTIVE = {
  Low: 'bg-emerald-500 text-white border-emerald-500',
  Medium: 'bg-amber-500 text-white border-amber-500',
  High: 'bg-red-500 text-white border-red-500',
}

const STATUS_STYLE = {
  Open: { dot: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-300' },
  'In Progress': { dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-300' },
  Resolved: { dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-300' },
}

function StatusPill({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.Open
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${s.text}`}>
      <span className={`w-2 h-2 rounded-full ${s.dot}`} />
      {status}
    </span>
  )
}

function RaiseTicketCard() {
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0])
  const [subject, setSubject] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState([])
  const [submitting, setSubmitting] = useState(false)

  const canSubmit = subject.trim() && description.trim() && !submitting

  const onPickFiles = (e) => {
    const picked = Array.from(e.target.files || [])
    if (picked.length) setFiles((prev) => [...prev, ...picked])
    e.target.value = ''
  }
  const removeFile = (idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    try {
      const ticket = await ticketStore.createTicket({
        issueType,
        subject: subject.trim(),
        priority,
        description: description.trim(),
        attachments: files.map((f) => f.name),
      })
      toast.success(`Ticket ${ticket.id} raised successfully. Our team will get back to you.`)
      setIssueType(ISSUE_TYPES[0])
      setSubject('')
      setPriority('Medium')
      setDescription('')
      setFiles([])
    } catch {
      toast.error('Could not raise the ticket. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Raise a support ticket" subtitle="Tell us what’s wrong and we’ll get back to you" />
      <form onSubmit={handleSubmit} className="px-5 pb-5 space-y-4" noValidate>
        <Field label="Issue type" required>
          <Select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
            {ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>

        <Field label="Subject" required>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Short summary of the issue" />
        </Field>

        <div>
          <span className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5">Priority</span>
          <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                aria-pressed={priority === p}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
                  priority === p ? PRIORITY_ACTIVE[p] : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <Field label="Description" required>
          <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue in detail — what you expected, what happened, and steps to reproduce." />
        </Field>

        <div>
          <span className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5">Attachments</span>
          <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-xl border-2 border-dashed border-gray-200 dark:border-white/15 text-gray-500 dark:text-slate-400 hover:border-brand-400 hover:bg-brand-50/40 dark:hover:bg-white/5 cursor-pointer transition">
            <Paperclip className="w-5 h-5" />
            <span className="text-xs">Click to attach images, PDFs or docs</span>
            <input type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt" onChange={onPickFiles} className="hidden" />
          </label>
          {files.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300 bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-lg px-2.5 py-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="flex-1 truncate">{f.name}</span>
                  <button type="button" onClick={() => removeFile(i)} aria-label={`Remove ${f.name}`} className="text-gray-400 hover:text-red-500 transition shrink-0">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={submitting} disabled={!canSubmit}>Submit ticket</Button>
        </div>
      </form>
    </Card>
  )
}

function TicketList({ tickets }) {
  const columns = [
    { key: 'id', label: 'Ticket ID', cellClassName: 'font-mono text-xs whitespace-nowrap', render: (t) => t.id },
    { key: 'subject', label: 'Subject', render: (t) => <span className="block max-w-[220px] truncate">{t.subject}</span> },
    { key: 'issueType', label: 'Issue type', cellClassName: 'text-xs text-gray-500 dark:text-slate-400 whitespace-nowrap', render: (t) => t.issueType || '—' },
    { key: 'priority', label: 'Priority', render: (t) => <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge> },
    { key: 'status', label: 'Status', render: (t) => <StatusPill status={t.status} /> },
    { key: 'date', label: 'Submitted', cellClassName: 'text-xs text-gray-500 dark:text-slate-400 whitespace-nowrap', render: (t) => t.date },
  ]
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-800 dark:text-slate-100 mb-2 px-1">My tickets</h3>
      <Table
        columns={columns}
        rows={tickets}
        rowKey={(t) => t.id}
        empty={<EmptyState icon={IconForms} title="No tickets yet" message="You haven't raised any support tickets yet." className="py-8!" />}
      />
    </div>
  )
}

// ---------- contact -------------------------------------------------------

function ContactRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{label}</p>
        <div className="text-sm text-gray-800 dark:text-slate-100 font-medium break-words">{children}</div>
      </div>
    </div>
  )
}

function ContactCard() {
  const openAssistant = () => window.dispatchEvent(new CustomEvent('netflow:assistant-open'))
  return (
    <Card>
      <CardHeader title="Contact support" subtitle="Reach us directly" />
      <div className="px-5 pb-5 space-y-4">
        <ContactRow icon={Mail} label="Support email">
          <a href="mailto:support@netflow.app" className="text-brand-600 dark:text-brand-300 hover:underline">support@netflow.app</a>
        </ContactRow>
        <ContactRow icon={Phone} label="Phone">
          <a href="tel:+911800123456" className="text-brand-600 dark:text-brand-300 hover:underline">+91 1800 123 456</a>
        </ContactRow>
        <ContactRow icon={Clock} label="Business hours">
          Mon–Fri, 9:00 AM – 6:00 PM IST
        </ContactRow>
        <Button variant="primary" icon={MessageSquare} className="w-full" onClick={openAssistant}>
          Start live chat
        </Button>
      </div>
    </Card>
  )
}

// ---------- page ----------------------------------------------------------

export default function HelpSupport() {
  const user = useUser()
  const tickets = useTickets()
  // The Platform Super Admin operates the platform, so the ticket feature is
  // hidden for that tier everywhere — here as well as in the top bar.
  const canRaiseTicket = user && !isPlatformAdmin(user)

  return (
    <AppShell title="Help & Support" subtitle="Guides, FAQs and ways to reach us">
      <div className="space-y-5 animate-slide-up">
        <FaqSection />
        {canRaiseTicket ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            <div className="lg:col-span-2 space-y-5">
              <RaiseTicketCard />
              <TicketList tickets={tickets} />
            </div>
            <ContactCard />
          </div>
        ) : (
          <div className="max-w-md">
            <ContactCard />
          </div>
        )}
      </div>
    </AppShell>
  )
}
