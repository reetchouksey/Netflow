// components/platform/AdminModal.jsx
// Two jobs for the Platform Super Admin, one dialog: invite an additional admin
// into a tenant, or hand the primary admin seat to someone else. In change mode
// the seat can go to an existing admin (promotion) or to a new person, who gets
// invited into the role.

import { useState } from 'react'
import { Modal, Button, Field, Input, Select } from '../ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SOMEONE_ELSE = '__new__'

export default function AdminModal({ mode, org, onClose, onSubmit }) {
  const changing = mode === 'change'
  const current = org.admins.find((a) => a.isPrimary)
  const candidates = org.admins.filter((a) => !a.isPrimary)

  const [pick, setPick] = useState(changing && candidates.length ? candidates[0].id : SOMEONE_ELSE)
  const [form, setForm] = useState({ name: '', email: '' })
  const [errors, setErrors] = useState({})

  const usingNewPerson = !changing || pick === SOMEONE_ELSE

  const set = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  const submit = () => {
    let payload
    if (usingNewPerson) {
      const next = {}
      if (!form.name.trim()) next.name = 'Enter their full name.'
      if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.'
      if (Object.keys(next).length) {
        setErrors(next)
        return
      }
      payload = { name: form.name, email: form.email }
    } else {
      const chosen = org.admins.find((a) => a.id === pick)
      payload = { name: chosen.name, email: chosen.email }
    }

    try {
      onSubmit(payload)
    } catch (err) {
      setErrors({ email: err.message })
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={changing ? 'Change primary admin' : 'Invite admin'}
      subtitle={
        changing
          ? `${current?.name || 'The current admin'} stays on as an admin of ${org.name}, without the primary seat.`
          : `They'll get admin access to ${org.name} once they accept the invite.`
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>{changing ? 'Transfer primary seat' : 'Send invite'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {changing && candidates.length > 0 && (
          <Field label="Hand the primary seat to" hint="Existing admins are promoted straight away.">
            <Select value={pick} onChange={(e) => setPick(e.target.value)}>
              {candidates.map((a) => (
                <option key={a.id} value={a.id}>{a.name} — {a.email}</option>
              ))}
              <option value={SOMEONE_ELSE}>Someone else…</option>
            </Select>
          </Field>
        )}

        {usingNewPerson && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full name" required error={errors.name}>
              <Input value={form.name} onChange={set('name')} placeholder="Jane Cooper" invalid={!!errors.name} autoFocus />
            </Field>
            <Field label="Work email" required error={errors.email}>
              <Input type="email" value={form.email} onChange={set('email')} placeholder="jane@acme.com" invalid={!!errors.email} />
            </Field>
          </div>
        )}
      </div>
    </Modal>
  )
}
