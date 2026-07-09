// Shared - Profile.jsx
// Lets any logged-in user see their own account details: name, email, role,
// department, who their reporting manager is, and who their HR partner is.
// Reads GET /api/users/me/profile (role + manager + HR populated) and falls back
// to the cached auth user while loading.

import { useEffect, useRef, useState } from 'react'
import AppShell from '../components/AppShell'
import { api, toAbsoluteUrl } from '../utils/api'
import { authStore, useUser, initials, ROLE_LABELS } from '../utils/auth'
import { Button, Card, CardHeader, Badge, Field, Input, Select, Skeleton, Modal } from '../components/ui'
import { IconUsers, IconMail, IconCheck, IconEdit } from '../components/icons'

// Human-friendly employee identifier: use the stored one, else derive a stable
// short code from the account id so every profile always shows an ID.
const employeeCode = (u) =>
  u?.employeeId || (u?._id ? `EMP-${String(u._id).slice(-6).toUpperCase()}` : '—')

const toDateInput = (d) => {
  if (!d) return ''
  try { return new Date(d).toISOString().slice(0, 10) } catch { return '' }
}

function Row({ label, value, hint, loading }) {
  return (
    <div className="grid grid-cols-3 gap-4 py-3.5">
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="col-span-2 text-sm text-gray-900 font-medium break-words">
        {value || (
          loading
            ? <Skeleton className="h-4 w-32" />
            : <span className="text-gray-400 font-normal">{hint || 'Not set'}</span>
        )}
      </dd>
    </div>
  )
}

function PersonRow({ person, avatarClass = 'bg-slate-100 text-slate-700' }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${avatarClass}`}>
        {initials(person.name)}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">{person.name}</p>
        <p className="text-xs text-gray-500 truncate">
          {person.email}
          {person.department ? ` · ${person.department}` : ''}
        </p>
      </div>
    </div>
  )
}

function Profile() {
  const cached = useUser()
  const [profile, setProfile] = useState(cached)
  const [reports, setReports] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Out-of-office state (seeded from the loaded profile).
  const [ooo, setOoo] = useState({ enabled: false, from: '', until: '', note: '', delegateId: '' })
  const [oooSaving, setOooSaving] = useState(false)
  const [oooMsg, setOooMsg] = useState('')
  const [activeUsers, setActiveUsers] = useState([])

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
        setReports(data.reports || [])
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
  const manager = user?.managerId && typeof user.managerId === 'object' ? user.managerId : null
  const hr = user?.hrId && typeof user.hrId === 'object' ? user.hrId : null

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

  const joined = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : null
  const lastLogin = user?.lastLogin
    ? new Date(user.lastLogin).toLocaleString()
    : null

  return (
    <AppShell title="My profile" subtitle="Your account details and reporting line">
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 animate-fade-in">
          {error}
        </div>
      )}

      <div className="max-w-2xl space-y-5 animate-slide-up">
        {/* Identity header */}
        <Card className="overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500" />
          <div className="px-6 pb-6">
            <div className="flex items-end justify-between gap-4 -mt-8">
              <div className="flex items-end gap-4 min-w-0">
                {user?.avatar ? (
                  <img
                    src={toAbsoluteUrl(user.avatar)}
                    alt={user?.name || 'Profile photo'}
                    className="w-20 h-20 rounded-2xl object-cover ring-4 ring-white shadow-pop shrink-0 bg-gray-100"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-2xl font-bold ring-4 ring-white shadow-pop shrink-0">
                    {initials(user?.name)}
                  </div>
                )}
                <div className="min-w-0 pb-1">
                  <h2 className="text-lg font-bold text-gray-900 tracking-tight truncate">{user?.name || 'Guest'}</h2>
                  {user?.designation && (
                    <p className="text-sm font-medium text-gray-600 truncate">{user.designation}</p>
                  )}
                  <p className="text-sm text-gray-500 truncate flex items-center gap-1.5">
                    <IconMail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    {user?.email || ''}
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" icon={IconEdit} onClick={openEdit} className="mb-1 shrink-0">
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

        {/* Personal information */}
        <Card>
          <CardHeader title="Personal information" subtitle="Account details on record" />
          <div className="px-5 pb-4">
            <dl className="divide-y divide-gray-50">
              <Row label="Full name" value={user?.name} loading={loading} />
              <Row label="Employee ID" value={employeeCode(user)} loading={loading} />
              <Row label="Designation" value={user?.designation} hint="Not set" loading={loading} />
              <Row label="Email" value={user?.email} loading={loading} />
              <Row label="Phone number" value={user?.phone} hint="Not set" loading={loading} />
              <Row label="Role" value={roleLabel} loading={loading} />
              <Row label="Department" value={user?.department} loading={loading} />
              <Row label="Account status" value={user?.isActive === false ? 'Inactive' : 'Active'} loading={loading} />
              <Row label="Joining date" value={joined} hint="Unknown" loading={loading} />
              <Row label="Last login" value={lastLogin} hint="Never" loading={loading} />
            </dl>
          </div>
        </Card>

        {/* Out of office */}
        <Card>
          <CardHeader
            title="Out of office"
            subtitle="While you're away, new approvals assigned to you will be routed to your chosen delegate."
            actions={
              <button
                type="button"
                role="switch"
                aria-checked={ooo.enabled}
                onClick={toggleOoo}
                disabled={oooSaving}
                title={ooo.enabled ? 'Turn off' : 'Turn on'}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-1 ${ooo.enabled ? 'bg-gradient-to-r from-indigo-600 to-violet-600' : 'bg-gray-300'}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${ooo.enabled ? 'translate-x-5' : 'translate-x-1'}`} />
              </button>
            }
          />

          {ooo.enabled && (
            <div className="px-5 pb-5 space-y-4 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="From" hint="Optional">
                  <Input
                    type="date"
                    value={ooo.from}
                    onChange={(e) => setOoo((p) => ({ ...p, from: e.target.value }))}
                  />
                </Field>
                <Field label="Until" hint="Optional">
                  <Input
                    type="date"
                    value={ooo.until}
                    onChange={(e) => setOoo((p) => ({ ...p, until: e.target.value }))}
                  />
                </Field>
              </div>
              <Field label="Note" hint="Optional">
                <Input
                  type="text"
                  value={ooo.note}
                  onChange={(e) => setOoo((p) => ({ ...p, note: e.target.value }))}
                  placeholder="e.g. On annual leave"
                />
              </Field>

              <Field label="Delegate">
                <Select
                  value={ooo.delegateId}
                  onChange={(e) => setOoo((p) => ({ ...p, delegateId: e.target.value }))}
                >
                  <option value="">Select a delegate...</option>
                  {activeUsers.filter(u => u._id !== user?._id).map(u => (
                    <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
                  ))}
                </Select>
              </Field>

              <div className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                ooo.delegateId
                  ? 'border-gray-100 bg-gray-50 text-gray-600'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}>
                {ooo.delegateId
                  ? 'Approvals will be routed to your selected delegate.'
                  : 'You have no delegate set. Approvals will not be redirected. Please select a delegate.'}
              </div>

              <div className="flex items-center gap-3">
                <Button variant="primary" size="md" loading={oooSaving} onClick={() => saveOoo()}>
                  Save dates
                </Button>
                {oooMsg && (
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${oooMsg === 'Saved' ? 'text-emerald-600' : 'text-gray-500'}`}>
                    {oooMsg === 'Saved' && <IconCheck className="w-3.5 h-3.5" />}
                    {oooMsg}
                  </span>
                )}
              </div>
            </div>
          )}

          {!ooo.enabled && oooMsg && (
            <p className="px-5 pb-4 -mt-1 text-xs text-gray-500">{oooMsg}</p>
          )}
        </Card>

        {/* Reporting manager */}
        <Card>
          <CardHeader title="Reporting manager" subtitle="Your direct line for approvals and escalations" />
          <div className="px-5 pb-5">
            {manager ? (
              <PersonRow person={manager} avatarClass="bg-indigo-50 text-indigo-700" />
            ) : loading ? (
              <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                No manager assigned yet. Ask an admin to set your reporting manager in the Admin Panel.
              </p>
            )}
          </div>
        </Card>

        {/* HR partner */}
        <Card>
          <CardHeader title="Your HR partner" subtitle="Point of contact for people matters" />
          <div className="px-5 pb-5">
            {hr ? (
              <PersonRow person={hr} avatarClass="bg-emerald-50 text-emerald-700" />
            ) : loading ? (
              <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                No HR partner assigned yet. Ask an admin to set your HR partner in the Admin Panel.
              </p>
            )}
          </div>
        </Card>

        {/* Direct reports */}
        <Card>
          <CardHeader
            title="People reporting to you"
            subtitle="Direct reports in your team"
            actions={reports.length > 0 ? (
              <Badge tone="gray">{reports.length} {reports.length === 1 ? 'report' : 'reports'}</Badge>
            ) : null}
          />
          <div className="px-5 pb-4">
            {reports.length === 0 ? (
              loading ? (
                <div className="space-y-3 pb-1">
                  {[0, 1].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-3.5 w-36" />
                        <Skeleton className="h-3 w-48" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3 pb-2 text-sm text-gray-500">
                  <span className="w-9 h-9 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0">
                    <IconUsers className="w-4 h-4 text-gray-400" />
                  </span>
                  No one reports to you yet.
                </div>
              )
            ) : (
              <ul className="divide-y divide-gray-50">
                {reports.map((r) => (
                  <li key={r._id} className="flex items-center gap-3 py-3">
                    <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                      {initials(r.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900 truncate flex items-center gap-2">
                        {r.name}
                        {r.isActive === false && <Badge tone="gray">Inactive</Badge>}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{r.email}</p>
                    </div>
                    <div className="text-right shrink-0">
                      {r.role?.name && (
                        <Badge tone="brand">{ROLE_LABELS[r.role.name] || r.role.name}</Badge>
                      )}
                      {r.department && (
                        <p className="text-[11px] text-gray-400 mt-1">{r.department}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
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
