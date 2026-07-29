// components/platform/ManageAdminsModal.jsx
// Add, promote, re-invite and remove a tenant's administrators in one place,
// reachable from the "⋮" menu in the organization table. Mutations go straight
// to the store and the list re-reads from it, so each action is reflected
// immediately without closing the dialog.

import { useState } from 'react'
import { Modal, Button, Field, Input, toast } from '../ui'
import { Crown, Mail, Trash2, UserPlus } from 'lucide-react'
import { platformStore, usePlatformOrg } from '../../lib/platformStore'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const STATUS_TONE = {
  Active: 'bg-emerald-50 text-emerald-700',
  Invited: 'bg-amber-50 text-amber-700',
  Suspended: 'bg-rose-50 text-rose-700',
}

export default function ManageAdminsModal({ orgId, onClose }) {
  const org = usePlatformOrg(orgId)
  const [form, setForm] = useState({ name: '', email: '' })
  const [errors, setErrors] = useState({})
  // Removal is confirmed inline rather than in a second modal stacked on top.
  const [confirmingRemoval, setConfirmingRemoval] = useState(null)

  if (!org) return null

  const set = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  const invite = () => {
    const next = {}
    if (!form.name.trim()) next.name = "Enter the admin's name."
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address.'
    if (Object.keys(next).length) {
      setErrors(next)
      return
    }
    try {
      platformStore.inviteAdmin(org.id, form)
      toast.success(`Admin invite sent to ${form.email.trim().toLowerCase()}`)
      setForm({ name: '', email: '' })
    } catch (err) {
      setErrors({ email: err.message })
    }
  }

  const promote = (admin) => {
    const next = platformStore.makePrimary(org.id, admin.id)
    toast.success(`${next.name} is now the primary admin`)
  }

  const resend = (admin) => {
    platformStore.resendInvite(org.id, admin.id)
    toast.success(`Invite resent to ${admin.email}`)
  }

  const remove = (admin) => {
    platformStore.removeAdmin(org.id, admin.id)
    setConfirmingRemoval(null)
    toast.success(`${admin.name} no longer administers ${org.name}`)
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Administrators of ${org.name}`}
      subtitle="Invite another admin, hand over the primary seat, or remove someone's access."
      footer={<Button variant="secondary" onClick={onClose}>Done</Button>}
    >
      <div className="space-y-5">
        <section className="rounded-xl border border-gray-100 dark:border-white/10 p-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2.5">
            Add an admin
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 sm:items-start">
            <Field label="Name" error={errors.name}>
              <Input value={form.name} onChange={set('name')} placeholder="Jane Cooper" invalid={!!errors.name} />
            </Field>
            <Field label="Email" error={errors.email}>
              <Input type="email" value={form.email} onChange={set('email')} placeholder="jane@acme.com" invalid={!!errors.email} />
            </Field>
            <div className="sm:pt-[26px]">
              <Button icon={UserPlus} onClick={invite} className="w-full sm:w-auto">Invite</Button>
            </div>
          </div>
          <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-2">
            They receive an invite and can administer this organization once they accept.
          </p>
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 mb-2">
            Current admins ({org.admins.length})
          </h3>
          <ul className="divide-y divide-gray-100 dark:divide-white/5">
            {org.admins.map((a) => (
              <li key={a.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="w-8 h-8 rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                    {a.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[13px] font-semibold text-gray-800 dark:text-slate-200 truncate">{a.name}</span>
                      {a.isPrimary && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-100 shrink-0">
                          <Crown className="w-2.5 h-2.5" />
                          Primary
                        </span>
                      )}
                    </span>
                    <span className="block text-[11px] text-gray-400 dark:text-slate-500 truncate">{a.email}</span>
                  </span>

                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${STATUS_TONE[a.status] || STATUS_TONE.Active}`}>
                    {a.status}
                  </span>

                  <span className="flex items-center gap-1.5 shrink-0">
                    {!a.isPrimary && (
                      <Button size="xs" variant="secondary" icon={Crown} onClick={() => promote(a)}>
                        Make primary
                      </Button>
                    )}
                    <Button size="xs" variant="secondary" icon={Mail} onClick={() => resend(a)}>
                      Resend
                    </Button>
                    <Button
                      size="xs"
                      variant="dangerGhost"
                      icon={Trash2}
                      disabled={a.isPrimary}
                      title={a.isPrimary ? 'Hand the primary seat to someone else first' : `Remove ${a.name}`}
                      onClick={() => setConfirmingRemoval(a.id)}
                    >
                      Remove
                    </Button>
                  </span>
                </div>

                {confirmingRemoval === a.id && (
                  <div className="mt-2 ml-11 flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2">
                    <p className="text-[12px] text-rose-700 dark:text-rose-300 flex-1 min-w-[200px]">
                      Remove {a.name}? They keep their account but lose administrator access.
                    </p>
                    <Button size="xs" variant="secondary" onClick={() => setConfirmingRemoval(null)}>Cancel</Button>
                    <Button size="xs" variant="danger" onClick={() => remove(a)}>Remove admin</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-gray-400 dark:text-slate-500 mt-2">
            The primary admin can't be removed — promote someone else first, so the organization is never left without
            an accountable owner.
          </p>
        </section>
      </div>
    </Modal>
  )
}
