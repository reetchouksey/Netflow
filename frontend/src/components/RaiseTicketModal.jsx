// RaiseTicketModal.jsx
// Compact "Report an issue" form shown from the top bar. Submission is mocked
// in lib/ticketStore — no network call is made. Raised tickets appear in
// "My tickets" on the Help & Support page.

import { useState } from 'react'
import { Button, Field, Input, Modal, Select, Textarea, toast } from './ui'
import { ISSUE_TYPES, PRIORITIES, ticketStore } from '../lib/ticketStore'

const BLANK = {
  issueType: ISSUE_TYPES[0],
  subject: '',
  priority: 'Medium',
  description: '',
}

// Mounted only while open (see RaiseTicketButton), so every visit starts from
// a blank form without needing a reset effect.
export default function RaiseTicketModal({ open, onClose }) {
  const [form, setForm] = useState(BLANK)
  const [submitting, setSubmitting] = useState(false)

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }))
  const canSubmit = form.subject.trim() && form.description.trim() && !submitting

  const handleSubmit = async () => {
    if (!canSubmit) return
    setSubmitting(true)
    try {
      const ticket = await ticketStore.createTicket({
        issueType: form.issueType,
        subject: form.subject.trim(),
        priority: form.priority,
        description: form.description.trim(),
      })
      toast.success(`Ticket ${ticket.id} raised successfully. Our team will get back to you.`)
      onClose?.()
    } catch {
      toast.error('Could not raise the ticket. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose?.()}
      title="Report an issue"
      subtitle="Tell us what went wrong and our support team will pick it up."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="primary" onClick={handleSubmit} loading={submitting} disabled={!canSubmit}>
            Submit ticket
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Issue type" required>
          <Select value={form.issueType} onChange={set('issueType')}>
            {ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>

        <Field label="Subject" required>
          <Input
            value={form.subject}
            onChange={set('subject')}
            placeholder="Short summary of the issue"
          />
        </Field>

        <Field label="Priority">
          <Select value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </Field>

        <Field label="Description" required>
          <Textarea
            rows={4}
            value={form.description}
            onChange={set('description')}
            placeholder="Describe the issue — what you expected, what happened, and steps to reproduce."
          />
        </Field>
      </div>
    </Modal>
  )
}
