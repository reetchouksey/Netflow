// components/platform/PlanFormModal.jsx
// Create/edit dialog for subscription tiers. Entitlement fields are left blank
// to mean "unlimited", which is how the quota meters on the org detail page read
// a null limit.

import { useState } from 'react'
import { Modal, Button, Field, Input, Textarea } from '../ui'

const LIMIT_FIELDS = [
  { key: 'users', label: 'User seats' },
  { key: 'forms', label: 'Forms' },
  { key: 'workflows', label: 'Workflows' },
  { key: 'storageGb', label: 'Storage (GB)' },
]

const toInput = (value) => (value === null || value === undefined ? '' : String(value))
const toLimit = (value) => (String(value).trim() === '' ? null : Number(value))

export default function PlanFormModal({ onClose, onSubmit, plan }) {
  const editing = Boolean(plan)
  const [form, setForm] = useState({
    name: plan?.name || '',
    price: plan?.price ?? 0,
    blurb: plan?.blurb || '',
    seats: plan?.seats || '',
    features: (plan?.features || []).join('\n'),
    limits: {
      users: toInput(plan?.limits?.users),
      forms: toInput(plan?.limits?.forms),
      workflows: toInput(plan?.limits?.workflows),
      storageGb: toInput(plan?.limits?.storageGb),
    },
  })
  const [errors, setErrors] = useState({})

  const set = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  const setLimit = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, limits: { ...f.limits, [key]: value } }))
  }

  const submit = () => {
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Enter a plan name.'
    if (Number(form.price) < 0 || Number.isNaN(Number(form.price))) next.price = 'Enter a monthly price.'
    if (Object.keys(next).length) {
      setErrors(next)
      return
    }

    try {
      onSubmit({
        name: form.name,
        price: form.price,
        blurb: form.blurb,
        seats: form.seats,
        features: form.features.split('\n'),
        limits: {
          users: toLimit(form.limits.users),
          forms: toLimit(form.limits.forms),
          workflows: toLimit(form.limits.workflows),
          storageGb: toLimit(form.limits.storageGb),
        },
      })
    } catch (err) {
      setErrors({ name: err.message })
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? `Edit ${plan.name} plan` : 'Create plan'}
      subtitle={
        editing
          ? 'Changes apply to every organization on this tier. Negotiated MRR stays as it is.'
          : 'Define the price and entitlements for a new subscription tier.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>{editing ? 'Save plan' : 'Create plan'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Plan name" required error={errors.name}>
            <Input value={form.name} onChange={set('name')} placeholder="Growth" invalid={!!errors.name} autoFocus />
          </Field>
          <Field label="Price per month (USD)" required error={errors.price} hint={errors.price ? undefined : '0 makes the plan free.'}>
            <Input type="number" min="0" value={form.price} onChange={set('price')} invalid={!!errors.price} />
          </Field>
        </div>

        <Field label="Description">
          <Input value={form.blurb} onChange={set('blurb')} placeholder="For growing departments running recurring approvals." />
        </Field>

        <Field label="Seat summary" hint="Shown under the price on the plan card.">
          <Input value={form.seats} onChange={set('seats')} placeholder="Up to 300 users" />
        </Field>

        <Field label="Features" hint="One per line.">
          <Textarea
            rows={5}
            value={form.features}
            onChange={set('features')}
            placeholder={'Unlimited workflows\nAnalytics dashboard\nSLA escalation'}
          />
        </Field>

        <div>
          <p className="text-xs font-semibold text-gray-700 dark:text-slate-300 mb-2">
            Entitlements <span className="font-normal text-gray-400 dark:text-slate-500">— leave blank for unlimited</span>
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {LIMIT_FIELDS.map((f) => (
              <Field key={f.key} label={f.label}>
                <Input
                  type="number"
                  min="0"
                  value={form.limits[f.key]}
                  onChange={setLimit(f.key)}
                  placeholder="∞"
                  className="px-3 py-2.5"
                />
              </Field>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
