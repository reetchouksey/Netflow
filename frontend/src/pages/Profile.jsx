// Shared - Profile.jsx
// Lets any logged-in user see and maintain their own account: name, email,
// role, department, out-of-office and notification channels.
// Reads GET /api/users/me/profile and falls back to the cached auth user
// while loading.

import { useEffect, useRef, useState } from 'react'
import AppShell from '../components/AppShell'
import { api, toAbsoluteUrl } from '../utils/api'
import { authStore, useUser, initials, ROLE_LABELS } from '../utils/auth'
import { Button, Card, Badge, Field, Input, Select, Skeleton, Modal } from '../components/ui'
import { IconMail, IconBell, IconCheck, IconEdit, IconChevronDown } from '../components/icons'
import { isAdmin, isPlatformAdmin } from '../config/rbac'

// Human-friendly employee identifier: use the stored one, else derive a stable
// short code from the account id so every profile always shows an ID.
const employeeCode = (u) =>
  u?.employeeId || (u?._id ? `EMP-${String(u._id).slice(-6).toUpperCase()}` : '—')

const toDateInput = (d) => {
  if (!d) return ''
  try { return new Date(d).toISOString().slice(0, 10) } catch { return '' }
}

// Label-above-value cell — laid out in a responsive multi-column grid so the
// full page width is used efficiently.
function DetailItem({ label, value, hint, loading }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900 dark:text-slate-100 font-medium break-words">
        {value || (
          loading
            ? <Skeleton className="h-4 w-24" />
            : <span className="text-gray-400 dark:text-slate-500 font-normal">{hint || 'Not set'}</span>
        )}
      </dd>
    </div>
  )
}

// Reusable collapsible panel: clickable header (title + subtitle + rotating
// chevron), keyboard operable, smooth height transition via grid-rows.
function CollapsibleSection({ title, subtitle, defaultExpanded = false, actions, children }) {
  const [open, setOpen] = useState(defaultExpanded)
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 pr-5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex-1 min-w-0 flex items-center gap-3 px-5 py-4 text-left hover:bg-gray-50/60 dark:hover:bg-white/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-l-[20px]"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-gray-900 dark:text-slate-100">{title}</span>
            {subtitle && <span className="block text-xs text-gray-500 dark:text-slate-400 mt-0.5">{subtitle}</span>}
          </span>
          <IconChevronDown className={`w-4 h-4 text-gray-400 dark:text-slate-500 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="border-t border-gray-100 dark:border-white/10">{children}</div>
        </div>
      </div>
    </Card>
  )
}

// On/off switch shared by out-of-office and each notification channel.
function ToggleSwitch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
      title={checked ? 'Turn off' : 'Turn on'}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-1 ${checked ? 'bg-gradient-to-r from-indigo-600 to-violet-600' : 'bg-gray-300 dark:bg-white/20'}`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${checked ? 'translate-x-5' : 'translate-x-1'}`} />
    </button>
  )
}

// One delivery channel (email / in-app) with its own switch.
function ChannelRow({ icon: Icon, title, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
        checked
          ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300'
          : 'bg-gray-50 text-gray-400 dark:bg-white/5 dark:text-slate-500'
      }`}>
        <Icon className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{title}</p>
        <p className="text-xs text-gray-500 dark:text-slate-400 truncate">{description}</p>
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} disabled={disabled} label={`${title} notifications`} />
    </div>
  )
}

function Profile() {
  const cached = useUser()
  const [profile, setProfile] = useState(cached)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Out-of-office state (seeded from the loaded profile).
  const [ooo, setOoo] = useState({ enabled: false, from: '', until: '', note: '', delegateId: '' })
  const [oooSaving, setOooSaving] = useState(false)
  const [oooMsg, setOooMsg] = useState('')
  const [activeUsers, setActiveUsers] = useState([])

  // Notification channels (seeded from the loaded profile; both on by default).
  const [notif, setNotif] = useState({ email: true, inApp: true })
  const [notifSaving, setNotifSaving] = useState(false)
  const [notifMsg, setNotifMsg] = useState('')

  // Self-service edit modal.
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', designation: '', phone: '', avatar: '' })
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    api.get('/api/users/me/profile')
      .then((data) => {
        if (cancelled) return
        setProfile(data.user)
        // The fetched record is the authoritative account for the active token.
        // Re-sync the auth store so the sidebar, top bar and RBAC always match
        // the logged-in user (prevents a stale cached user diverging from it).
        authStore.setUser(data.user)
        const o = data.user?.outOfOffice || {}
        setOoo({
          enabled: !!o.enabled,
          from: toDateInput(o.from),
          until: toDateInput(o.until),
          note: o.note || '',
          delegateId: typeof o.delegateId === 'object' ? (o.delegateId?._id || '') : (o.delegateId || '')
        })
        const n = data.user?.notificationPreferences || {}
        setNotif({ email: n.email !== false, inApp: n.inApp !== false })
      })
      .catch((e) => { if (!cancelled) setError(e.message || 'Failed to load profile') })
      .finally(() => { if (!cancelled) setLoading(false) })

    api.get('/api/users?isActive=true&limit=1000')
      .then((data) => { if (!cancelled) setActiveUsers(data.users || []) })
      .catch((e) => console.error('Failed to load active users:', e))

    return () => { cancelled = true }
  }, [])

  const openEdit = () => {
    setEditError('')
    setEditForm({
      name: user?.name || '',
      designation: user?.designation || '',
      phone: user?.phone || '',
      avatar: user?.avatar || ''
    })
    setEditOpen(true)
  }

  const onPickPhoto = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setEditError('')
    try {
      const res = await api.upload(file)
      setEditForm((p) => ({ ...p, avatar: res.file?.url || p.avatar }))
    } catch (err) {
      setEditError(err.message || 'Photo upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const saveProfile = async () => {
    setEditSaving(true)
    setEditError('')
    try {
      const data = await api.put('/api/users/me', {
        name: editForm.name,
        designation: editForm.designation,
        phone: editForm.phone,
        avatar: editForm.avatar || null
      })
      setProfile(data.user)
      authStore.setUser(data.user)
      setEditOpen(false)
    } catch (err) {
      setEditError(err.message || 'Could not save profile')
    } finally {
      setEditSaving(false)
    }
  }

  const user = profile || cached
  const roleName = user?.role?.name
  const roleLabel = roleName ? (ROLE_LABELS[roleName] || roleName) : '—'

  const saveOoo = async (next = ooo) => {
    setOooSaving(true)
    setOooMsg('')
    try {
      const data = await api.put('/api/users/me/out-of-office', {
        enabled: next.enabled,
        from: next.from || null,
        until: next.until || null,
        note: next.note || null,
        delegateId: next.delegateId || null
      })
      setProfile(data.user)
      setOooMsg('Saved')
      setTimeout(() => setOooMsg(''), 2500)
    } catch (e) {
      setOooMsg(e.message || 'Could not save')
    } finally {
      setOooSaving(false)
    }
  }

  const toggleOoo = () => {
    const next = { ...ooo, enabled: !ooo.enabled }
    setOoo(next)
    saveOoo(next)
  }

  // Each switch saves on its own; the previous value is restored if the call
  // fails so the UI never claims a preference the server didn't accept.
  const toggleNotif = async (channel) => {
    const previous = notif
    const next = { ...notif, [channel]: !notif[channel] }
    setNotif(next)
    setNotifSaving(true)
    setNotifMsg('')
    try {
      const data = await api.put('/api/users/me/notification-preferences', next)
      setProfile(data.user)
      authStore.setUser(data.user)
      setNotifMsg('Saved')
      setTimeout(() => setNotifMsg(''), 2500)
    } catch (e) {
      setNotif(previous)
      setNotifMsg(e.message || 'Could not save')
    } finally {
      setNotifSaving(false)
    }
  }

  const canSetNotifications = isPlatformAdmin(user) || isAdmin(user)
  const notifSummary = notif.email && notif.inApp
    ? 'Email and in-app'
    : notif.email
      ? 'Email only'
      : notif.inApp
        ? 'In-app only'
        : 'All channels off'

  const joined = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : null
  const lastLogin = user?.lastLogin
    ? new Date(user.lastLogin).toLocaleString()
    : null

  return (
    <AppShell title="My profile" subtitle="Your account details and preferences">
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 animate-fade-in">
          {error}
        </div>
      )}

      <div className="space-y-5 animate-slide-up">
        {/* Identity header — muted pastel banner */}
        <Card className="overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-indigo-100 via-violet-100 to-blue-100 dark:from-indigo-500/15 dark:via-violet-500/15 dark:to-blue-500/15" />
          <div className="px-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 -mt-8">
              <div className="flex items-end gap-4 min-w-0">
                {user?.avatar ? (
                  <img
                    src={toAbsoluteUrl(user.avatar)}
                    alt={user?.name || 'Profile photo'}
                    className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white dark:ring-[#111a2e] shadow-pop shrink-0 bg-gray-100"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-2xl font-bold ring-4 ring-white dark:ring-[#111a2e] shadow-pop shrink-0">
                    {initials(user?.name)}
                  </div>
                )}
                <div className="min-w-0 pb-1">
                  <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 tracking-tight truncate">{user?.name || 'Guest'}</h2>
                  {user?.designation && (
                    <p className="text-sm font-medium text-gray-600 dark:text-slate-300 truncate">{user.designation}</p>
                  )}
                  <p className="text-sm text-gray-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                    <IconMail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    {user?.email || ''}
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" icon={IconEdit} onClick={openEdit} className="mb-1 shrink-0 self-start sm:self-auto">
                Edit profile
              </Button>
            </div>
            <div className="flex items-center gap-2 mt-4 flex-wrap">
              <Badge tone="brand" dot>{roleLabel}</Badge>
              {user?.department && <Badge tone="gray">{user.department}</Badge>}
              <Badge tone="violet">{employeeCode(user)}</Badge>
              <Badge tone={user?.isActive === false ? 'red' : 'green'} dot>
                {user?.isActive === false ? 'Inactive' : 'Active'}
              </Badge>
            </div>
          </div>
        </Card>

        {/* Personal information — expanded by default, multi-column grid */}
        <CollapsibleSection title="Personal information" subtitle="Account details on record" defaultExpanded>
          <div className="px-5 py-5">
            <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-5">
              <DetailItem label="Full name" value={user?.name} loading={loading} />
              <DetailItem label="Employee ID" value={employeeCode(user)} loading={loading} />
              <DetailItem label="Designation" value={user?.designation} hint="Not set" loading={loading} />
              <DetailItem label="Email" value={user?.email} loading={loading} />
              <DetailItem label="Phone number" value={user?.phone} hint="Not set" loading={loading} />
              <DetailItem label="Role" value={roleLabel} loading={loading} />
              <DetailItem label="Department" value={user?.department} loading={loading} />
              <DetailItem label="Account status" value={user?.isActive === false ? 'Inactive' : 'Active'} loading={loading} />
              <DetailItem label="Joining date" value={joined} hint="Unknown" loading={loading} />
              <DetailItem label="Last login" value={lastLogin} hint="Never" loading={loading} />
            </dl>
          </div>
        </CollapsibleSection>

        {/* Out of office — collapsed by default; toggle lives in the body */}
        <CollapsibleSection
          title="Out of office"
          subtitle={ooo.enabled ? 'On — approvals routed to your delegate' : 'Off — you are receiving approvals as normal'}
        >
          <div className="px-5 py-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-gray-600 dark:text-slate-300">
                While you&apos;re away, new approvals assigned to you will be routed to your chosen delegate.
              </p>
              <ToggleSwitch
                checked={ooo.enabled}
                onChange={toggleOoo}
                disabled={oooSaving}
                label="Out of office"
              />
            </div>

            {ooo.enabled && (
              <div className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="From" hint="Optional">
                    <Input type="date" value={ooo.from} onChange={(e) => setOoo((p) => ({ ...p, from: e.target.value }))} />
                  </Field>
                  <Field label="Until" hint="Optional">
                    <Input type="date" value={ooo.until} onChange={(e) => setOoo((p) => ({ ...p, until: e.target.value }))} />
                  </Field>
                </div>
                <Field label="Note" hint="Optional">
                  <Input type="text" value={ooo.note} onChange={(e) => setOoo((p) => ({ ...p, note: e.target.value }))} placeholder="e.g. On annual leave" />
                </Field>
                <Field label="Delegate">
                  <Select value={ooo.delegateId} onChange={(e) => setOoo((p) => ({ ...p, delegateId: e.target.value }))}>
                    <option value="">Select a delegate...</option>
                    {activeUsers.filter((u) => u._id !== user?._id).map((u) => (
                      <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
                    ))}
                  </Select>
                </Field>
                <div className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  ooo.delegateId
                    ? 'border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-slate-300'
                    : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                }`}>
                  {ooo.delegateId
                    ? 'Approvals will be routed to your selected delegate.'
                    : 'You have no delegate set. Approvals will not be redirected. Please select a delegate.'}
                </div>
                <div className="flex items-center gap-3">
                  <Button variant="primary" size="md" loading={oooSaving} onClick={() => saveOoo()}>Save dates</Button>
                  {oooMsg && (
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${oooMsg === 'Saved' ? 'text-emerald-600' : 'text-gray-500 dark:text-slate-400'}`}>
                      {oooMsg === 'Saved' && <IconCheck className="w-3.5 h-3.5" />}
                      {oooMsg}
                    </span>
                  )}
                </div>
              </div>
            )}
            {!ooo.enabled && oooMsg && (
              <p className="text-xs text-gray-500 dark:text-slate-400">{oooMsg}</p>
            )}
          </div>
        </CollapsibleSection>

        {/* Notification preferences — admin tiers choose their channels */}
        {canSetNotifications && (
          <CollapsibleSection
            title="Notification preferences"
            subtitle={`${notifSummary} — how NetFlow reaches you`}
          >
            <div className="px-5 py-5 space-y-4">
              <p className="text-sm text-gray-600 dark:text-slate-300">
                Choose where approvals, assignments and escalations are delivered. Keep both on
                to be notified by email and inside the app.
              </p>

              <div className="rounded-xl border border-gray-100 dark:border-white/10 divide-y divide-gray-100 dark:divide-white/10">
                <ChannelRow
                  icon={IconMail}
                  title="Email"
                  description={user?.email ? `Sent to ${user.email}` : 'Sent to your account email'}
                  checked={notif.email}
                  onChange={() => toggleNotif('email')}
                  disabled={notifSaving}
                />
                <ChannelRow
                  icon={IconBell}
                  title="In-app"
                  description="Shown in the bell menu inside NetFlow"
                  checked={notif.inApp}
                  onChange={() => toggleNotif('inApp')}
                  disabled={notifSaving}
                />
              </div>

              {!notif.email && !notif.inApp && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 animate-fade-in">
                  Both channels are off, so nothing will be sent to you. Pending approvals will
                  still be waiting on your Tasks page.
                </div>
              )}

              {notifMsg && (
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${notifMsg === 'Saved' ? 'text-emerald-600' : 'text-gray-500 dark:text-slate-400'}`}>
                  {notifMsg === 'Saved' && <IconCheck className="w-3.5 h-3.5" />}
                  {notifMsg}
                </span>
              )}
            </div>
          </CollapsibleSection>
        )}
      </div>

      {/* Self-service edit — name, designation, phone and photo only. Role,
          department and status stay admin-controlled. */}
      <Modal
        open={editOpen}
        onClose={() => !editSaving && setEditOpen(false)}
        title="Edit profile"
        subtitle="Update your personal details. Role and department are managed by an admin."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={editSaving}>Cancel</Button>
            <Button variant="primary" onClick={saveProfile} loading={editSaving} disabled={uploading}>Save changes</Button>
          </>
        }
      >
        {editError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{editError}</div>
        )}

        <div className="flex items-center gap-4 mb-5">
          {editForm.avatar ? (
            <img src={toAbsoluteUrl(editForm.avatar)} alt="Preview" className="w-16 h-16 rounded-2xl object-cover bg-gray-100 shrink-0" />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xl font-bold shrink-0">
              {initials(editForm.name || user?.name)}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept="image/*" onChange={onPickPhoto} className="hidden" />
            <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
              {editForm.avatar ? 'Change photo' : 'Upload photo'}
            </Button>
            {editForm.avatar && (
              <Button variant="dangerGhost" size="sm" onClick={() => setEditForm((p) => ({ ...p, avatar: '' }))}>
                Remove
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <Field label="Full name" required>
            <Input
              value={editForm.name}
              onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Your name"
            />
          </Field>
          <Field label="Designation" hint="e.g. Senior Product Manager">
            <Input
              value={editForm.designation}
              onChange={(e) => setEditForm((p) => ({ ...p, designation: e.target.value }))}
              placeholder="Your job title"
            />
          </Field>
          <Field label="Phone number">
            <Input
              type="tel"
              value={editForm.phone}
              onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="e.g. +91 98765 43210"
            />
          </Field>
        </div>
      </Modal>
    </AppShell>
  )
}

export default Profile
