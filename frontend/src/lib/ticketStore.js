// ticketStore.js
// MOCK / DEMO ONLY — support tickets never leave the browser.
//
// There is no /api/support/tickets endpoint yet, so raised tickets are kept in
// an external store and mirrored to localStorage purely so the demo survives a
// refresh. When the backend lands, replace the body of `createTicket` and
// `readInitial` with real calls (see the stubs at the bottom of this file) —
// every consumer already reads through this module, so nothing else changes.

import { useSyncExternalStore } from 'react'

const KEY = 'fs.tickets'
const SEQ_KEY = 'fs.tickets.seq'
const FIRST_TICKET_NO = 1001

export const ISSUE_TYPES = [
  'Request Sending Issue',
  'Request Receiving Issue',
  'Technical Issue',
  'Other',
]

export const PRIORITIES = ['Low', 'Medium', 'High']

export const PRIORITY_TONE = { Low: 'green', Medium: 'amber', High: 'red' }

const listeners = new Set()
let tickets = []

function readInitial() {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(tickets))
  } catch { /* storage unavailable — demo still works in memory */ }
}

// Sequential so demo IDs read naturally (TCK-1001, TCK-1002, ...).
function nextTicketId() {
  let seq = FIRST_TICKET_NO
  try {
    const saved = parseInt(localStorage.getItem(SEQ_KEY), 10)
    if (Number.isFinite(saved)) seq = saved
    localStorage.setItem(SEQ_KEY, String(seq + 1))
  } catch { /* storage unavailable */ }
  return `TCK-${seq}`
}

tickets = readInitial()

function emit() {
  for (const l of listeners) l()
}

export const ticketStore = {
  get: () => tickets,

  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  // MOCK submit. Resolves like an API would so callers can await it and show
  // a loading state, but nothing is sent anywhere.
  async createTicket({ issueType, subject, priority, description, attachments = [] }) {
    const ticket = {
      id: nextTicketId(),
      issueType,
      subject,
      priority,
      description,
      attachments,
      status: 'Open',
      createdAt: new Date().toISOString(),
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    }
    tickets = [ticket, ...tickets]
    persist()
    emit()
    return ticket
  },

  clear() {
    tickets = []
    persist()
    emit()
  },
}

const EMPTY = []

export function useTickets() {
  return useSyncExternalStore(ticketStore.subscribe, ticketStore.get, () => EMPTY)
}

// ---------------------------------------------------------------------------
// Future backend integration lives HERE, not in utils/api.js, so the real API
// layer stays free of endpoints that don't exist yet:
//
//   createTicket -> api.post('/api/support/tickets', payload)
//   readInitial  -> api.get('/api/support/tickets')
// ---------------------------------------------------------------------------
