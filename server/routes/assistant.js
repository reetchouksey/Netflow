// AI-02 - routes/assistant.js
// In-app AI assistant chatbot. Answers natural-language questions about the
// signed-in user's requests and approvals ("where is my request?", "who
// approved invoice #123?"). Answers are GROUNDED strictly in the user's own
// data and ROLE-SCOPED: regular users only see requests they submitted or were
// assigned; elevated roles (Admin/CEO/Manager) can search across all requests.

const express = require('express')

const Task = require('../models/Task')
const { protect } = require('../middleware/auth')
const { sendSuccess, sendError } = require('../utils/apiResponse')
const { isConfigured: llmConfigured, getModel, generateText } = require('../utils/llm')

const router = express.Router()

const ELEVATED_ROLES = ['Admin', 'CEO', 'Manager']
const isElevated = (user) => ELEVATED_ROLES.includes(user?.role?.name)

const SYSTEM = [
  "You are NetFlow's in-app AI assistant and product guide. NetFlow is a workflow, forms and approvals platform.",
  'You help the signed-in user in two ways:',
  '1) PRODUCT GUIDANCE — explain how to use the app (creating and filling forms, building and editing workflows, saving drafts, submitting requests, approvals, notifications, analytics, profile, roles). Use the APP GUIDE section for this and give clear, short step-by-step instructions.',
  "2) THEIR DATA — answer questions about the user's own requests and approvals using the CONTEXT section.",
  'Rules:',
  '- For how-to / "how do I" / guidance questions, use the APP GUIDE. Tailor the steps to the user\'s CURRENT SCREEN and ROLE when relevant, and tell them which menu item or button to click.',
  '- For questions about their requests/approvals, answer ONLY using CONTEXT. If it is not there, say you couldn\'t find that request or that you don\'t have access. NEVER invent names, dates, statuses, or requests.',
  '- If you are unsure whether something is possible, suggest where in the app to look rather than guessing.',
  '- Be concise, friendly and encouraging. Use short sentences or small bullet lists. Plain text, no markdown headings.',
  '- Refer to requests by their title (and the short ref in brackets). Do not expose long internal database ids.',
].join('\n')

// Compact product knowledge the model uses to guide users through the app.
// Kept role-agnostic here; the prompt also passes the user's role + screen.
const APP_GUIDE = [
  'Navigation: the left sidebar has sections — Workspace (Dashboard, Requests/Tasks, Forms, Notifications), Manage (Workflows, Analytics, Approval Routing), Administration (User Management, Audit Logs) and Account (Profile & Settings). Menu items only appear if the user\'s role allows them.',
  'Roles: Employees see their own dashboard, requests, forms, notifications and profile. Managers also get Workflows, Analytics, Approval Routing and can approve tasks. Admins additionally manage users, roles, audit logs and settings.',
  'Create a form: go to Forms → "New form". Choose a template or start blank, drag fields from the palette, set each field\'s label/required, then Save draft or Publish. Only published forms can be linked to a workflow or filled by others.',
  'Fill / submit a form: open Forms, pick a form and click Fill; complete the fields and Submit. Submitting can start a workflow if one is linked.',
  'Build a workflow: go to Workflows → "New workflow". Step 1 pick a template (or start from scratch), Step 2 build the canvas (drag node types: Start, Approval, Submit, Review, Condition, Notify, Timer, End; connect nodes by dragging from a node\'s bottom dot), Step 3 set name/category/linked form/access, Step 4 review and Publish. Use "Save as draft" any time to keep progress; drafts appear under the Drafts tab on the Workflows page. Double-click the canvas (or the Fullscreen button) to edit full-screen. Rename via the Rename button.',
  'Edit a workflow: on the Workflows page click Edit (or Continue for a draft), or double-click the row. Change nodes/settings and click Save changes; publishing makes it live.',
  'Approvals/Tasks: the Requests/Tasks page has tabs — "My requests" (things you submitted) and "Assigned to me" (approvals waiting on you). Open a request to Approve, Reject or Request changes; some steps need a comment or signature.',
  'Notifications: the bell (top bar) and Notifications page show approvals, escalations and updates; mark them read there.',
  'Analytics & reports (managers/admins): the Analytics page shows completion time, approval rates, SLA breaches and department KPIs, with CSV/Excel/PDF export.',
  'Profile & Settings: the Profile page shows your details and lets you edit your name, designation, phone and photo, and set Out-of-office so approvals route to a delegate while you are away.',
  'Admin — User Management: admins invite users, assign roles/departments/managers, and deactivate accounts.',
].join('\n')

const fmtDate = (d) => {
  if (!d) return 'unknown date'
  try {
    return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  } catch {
    return 'unknown date'
  }
}

const shortRef = (id) => String(id || '').slice(-6).toUpperCase()

const cleanTitle = (s) => (s || 'Untitled request').replace(/\s*—\s*Approval Required\s*$/i, '')

// Flatten a form-response's formData object into a short "key: value" string so
// the model can match things like an invoice/PO number a submitter typed.
const formDataToText = (fd) => {
  if (!fd || typeof fd !== 'object') return ''
  const parts = []
  for (const [k, v] of Object.entries(fd)) {
    let val = v
    if (v && typeof v === 'object') {
      if (Array.isArray(v)) val = v.map((x) => (x && typeof x === 'object' ? JSON.stringify(x) : x)).join(', ')
      else if (v.name) val = v.name // file upload
      else if (v.text) val = v.text // typed signature
      else val = JSON.stringify(v)
    }
    if (val === undefined || val === null || String(val).trim() === '') continue
    parts.push(`${k}: ${String(val).slice(0, 80)}`)
    if (parts.length >= 12) break
  }
  return parts.join('; ')
}

const ACTION_LABEL = {
  submitted: 'submitted',
  approved: 'approved',
  rejected: 'rejected',
  request_changes: 'requested changes',
  escalated: 'escalated',
  reassigned: 'reassigned',
}

// Render one task into a compact, grounded context block.
const formatTask = (t, n) => {
  const lines = []
  lines.push(`#${n} — ${cleanTitle(t.title)} [ref ${shortRef(t._id)}]`)
  if (t.formResponseId?.formId?.title) lines.push(`Form: ${t.formResponseId.formId.title}`)
  if (t.submittedBy?.name) {
    lines.push(`Submitted by: ${t.submittedBy.name}${t.submittedBy.department ? ` (${t.submittedBy.department})` : ''}`)
  }
  lines.push(`Status: ${t.status}`)
  if (t.status === 'pending' && t.assignedTo?.name) lines.push(`Currently waiting on: ${t.assignedTo.name}`)
  const hist = (t.approvalHistory || []).map((h) => {
    const who = h.performedBy?.name || 'someone'
    const act = ACTION_LABEL[h.action] || h.action
    const cm = h.comment ? ` — "${String(h.comment).slice(0, 120)}"` : ''
    return `   - ${who} ${act} on ${fmtDate(h.performedAt)}${cm}`
  })
  if (hist.length) {
    lines.push('History:')
    lines.push(...hist)
  }
  const fd = formDataToText(t.formResponseId?.formData)
  if (fd) lines.push(`Fields: ${fd}`)
  return lines.join('\n')
}

// Pull useful search terms out of the question (drop common filler words).
const STOP = new Set([
  'the', 'my', 'is', 'are', 'who', 'what', 'where', 'when', 'how', 'of', 'for', 'to', 'a', 'an',
  'request', 'requests', 'approved', 'approve', 'status', 'show', 'me', 'did', 'was', 'on', 'in',
  'and', 'please', 'tell', 'do', 'does', 'this', 'that', 'about', 'has', 'have', 'been', 'it',
])
const extractTerms = (msg) => {
  const tokens = String(msg).toLowerCase().match(/[a-z0-9#-]{2,}/g) || []
  const cleaned = tokens.map((x) => x.replace(/^#+/, '')).filter((x) => x && !STOP.has(x))
  return [...new Set(cleaned)].slice(0, 8)
}

const haystackFor = (t) => [
  t.title,
  t.formResponseId?.formId?.title,
  t.submittedBy?.name,
  t.assignedTo?.name,
  formDataToText(t.formResponseId?.formData),
  shortRef(t._id),
].filter(Boolean).join(' ').toLowerCase()

const scoreTask = (t, terms) => {
  const hay = haystackFor(t)
  let score = 0
  for (const term of terms) if (hay.includes(term)) score += 1
  return score
}

// GET /api/assistant/status — lets the UI hide the widget when no LLM is set.
router.get('/status', protect, (req, res) =>
  sendSuccess(res, { aiConfigured: llmConfigured(), model: llmConfigured() ? getModel() : null })
)

// POST /api/assistant/ask  { message, history? } -> { answer }
router.post('/ask', protect, async (req, res, next) => {
  try {
    if (!llmConfigured()) {
      return sendError(res, 'The assistant is not configured.', 'AI_NOT_CONFIGURED', 503)
    }

    const message = String((req.body && req.body.message) || '').trim()
    if (!message) return sendError(res, 'Ask a question first.', 'EMPTY_MESSAGE', 400)
    if (message.length > 1000) return sendError(res, 'That question is too long.', 'MESSAGE_TOO_LONG', 400)

    const history = Array.isArray(req.body && req.body.history) ? req.body.history.slice(-6) : []
    // The screen the user is currently on (sent by the widget) lets us give
    // context-aware guidance ("you're on the Forms page, click New form…").
    const screen = String((req.body && req.body.screen) || '').slice(0, 200)

    const me = req.user._id
    const elevated = isElevated(req.user)

    // Role-scoped candidate set. Non-elevated users only see their own requests
    // (submitted by them) and their approval queue (assigned to them).
    const baseQuery = elevated ? {} : { $or: [{ assignedTo: me }, { submittedBy: me }] }
    const candidates = await Task.find(baseQuery)
      .populate('submittedBy', 'name email department')
      .populate('assignedTo', 'name email department')
      .populate('workflowId', 'title')
      .populate({ path: 'formResponseId', select: 'formData formId', populate: { path: 'formId', select: 'title' } })
      .populate('approvalHistory.performedBy', 'name')
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(elevated ? 250 : 80)
      .lean()

    // Narrow to the requests the question is actually about. If nothing matches
    // the keywords, fall back to the most recent requests (handles vague
    // questions like "where are my requests?").
    const terms = extractTerms(message)
    let matched = candidates
    if (terms.length) {
      const scored = candidates
        .map((t) => ({ t, score: scoreTask(t, terms) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
      if (scored.length) matched = scored.map((x) => x.t)
    }

    const top = matched.slice(0, 15)
    const context = top.length
      ? top.map((t, i) => formatTask(t, i + 1)).join('\n\n')
      : 'No requests were found for this user.'

    const historyText = history
      .filter((h) => h && h.role && h.content)
      .map((h) => `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${String(h.content).slice(0, 400)}`)
      .join('\n')

    const prompt = [
      'APP GUIDE — how NetFlow works (use this for how-to / guidance questions):',
      APP_GUIDE,
      '',
      `The user's role is: ${req.user.role?.name || 'Employee'}.`,
      screen ? `The user's CURRENT SCREEN is: ${screen}.` : '',
      '',
      "CONTEXT — the requests this user is allowed to see (use this for questions about their data):",
      context,
      '',
      historyText ? `Recent conversation:\n${historyText}\n` : '',
      `User question: ${message}`,
      '',
      'For how-to questions use the APP GUIDE and the current screen. For questions about their requests, use ONLY the context above.',
    ].filter(Boolean).join('\n')

    let answer
    try {
      answer = await generateText(prompt, { system: SYSTEM, temperature: 0.2 })
    } catch (err) {
      console.error('assistant generateText error:', err.message)
      return sendError(res, 'The assistant is busy right now. Please try again in a moment.', 'AI_ERROR', 503)
    }

    return sendSuccess(res, {
      answer: (answer || '').trim() || "I couldn't find anything about that in your requests.",
      matched: top.length,
    })
  } catch (err) {
    next(err)
  }
})

module.exports = router
