// components/platform/OrgFormModal.jsx
// Create/edit dialog for tenants, used from the Organizations table and the org
// detail page. Passing an `org` switches it to edit mode; on create it also
// collects the first admin, since a tenant with nobody to run it is useless.
//
// Callers mount this conditionally (rather than toggling `open`) so the fields
// initialise from props on mount and no reset effect is needed.

import { useState } from 'react'
import { Modal, Button, Field, Input, Select } from '../ui'

const STATUSES = ['Trial', 'Active', 'Suspended']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// A date input wants 'YYYY-MM-DD' in local time, which is also the day the
// renewal countdown works from, so no timezone shifting can move it.
const toDateInput = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export default function OrgFormModal({ onClose, onSubmit, org, plans }) {
  const editing = Boolean(org)
  const [form, setForm] = useState({
    name: org?.name || '',
    adminName: '',
    adminEmail: '',
    plan: org?.plan || plans[0]?.name || '',
    status: org?.status || 'Trial',
    users: org?.users ?? 0,
    renewsOn: toDateInput(org?.renewsOn),
  })
  const [errors, setErrors] = useState({})

  const set = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  const submit = () => {
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Enter the organization name.'
    if (!editing) {
      if (!form.adminName.trim()) next.adminName = "Enter the admin's name."
      if (!EMAIL_RE.test(form.adminEmail.trim())) next.adminEmail = 'Enter a valid email address.'
    }
    if (Object.keys(next).length) {
      setErrors(next)
      return
    }
    onSubmit(form)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? `Edit ${org.name}` : 'Create organization'}
      subtitle={editing ? 'Update the tenant’s plan, seat count and status.' : 'Add a new tenant and invite its first administrator.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>{editing ? 'Save changes' : 'Create organization'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Organization name" required error={errors.name}>
          <Input value={form.name} onChange={set('name')} placeholder="Acme Corporation" invalid={!!errors.name} autoFocus />
        </Field>

        {!editing && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Primary admin" required error={errors.adminName} hint={errors.adminName ? undefined : 'They run the organization day to day.'}>
              <Input value={form.adminName} onChange={set('adminName')} placeholder="Jane Cooper" invalid={!!errors.adminName} />
            </Field>
            <Field label="Admin email" required error={errors.adminEmail} hint={errors.adminEmail ? undefined : 'An invite is sent to this address.'}>
              <Input type="email" value={form.adminEmail} onChange={set('adminEmail')} placeholder="jane@acme.com" invalid={!!errors.adminEmail} />
            </Field>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Plan">
            <Select value={form.plan} onChange={set('plan')}>
              {plans.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {editing && (
            <Field label="Licensed users" hint="Seats currently in use by this tenant.">
              <Input type="number" min="0" value={form.users} onChange={set('users')} />
            </Field>
          )}
          <Field
            label="Subscription ends"
            hint={
              editing
                ? 'Counted down on every organization view as it nears.'
                : 'Leave blank for a 14-day trial or a 12-month term.'
            }
          >
            <Input type="date" value={form.renewsOn} onChange={set('renewsOn')} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
