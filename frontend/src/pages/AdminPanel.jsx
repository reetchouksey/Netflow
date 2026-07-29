// Shared - AdminPanel.jsx
// Real user management. Pulls users from GET /api/users and roles from
// GET /api/roles. Admins can invite, change role, change department, and
// deactivate / reactivate users. Non-admins see a friendly forbidden screen.

import { useEffect, useMemo, useState } from 'react'
import AppShell from '../components/AppShell'
import QuotaNotice from '../components/QuotaNotice'
import { api } from '../utils/api'
import { useQuota } from '../lib/subscription'
import { useUser, DEPARTMENTS } from '../utils/auth'
import { canManageUsers } from '../utils/permissions'
import {
  Button,
  StatCard,
  Badge,
  StatusBadge,
  Field,
  Input,
  Select,
  SearchInput,
  Modal,
  ConfirmModal,
  Table,
  Pagination,
  EmptyState,
  SkeletonRows,
  SkeletonCards,
  toast,
} from '../components/ui'

const PER_PAGE = 10
import {
  IconPlus,
  IconUsers,
  IconShield,
  IconTrash,
  IconEdit,
  IconCheck,
  IconClose,
  IconAlert,
  IconUser,
  IconEye,
} from '../components/icons'

// ---------- role helpers --------------------------------------------------

// Show roles in a sensible order in the dropdown. Anything not in this list
// (e.g. a future custom role) is appended alphabetically.
const ROLE_ORDER = [
  'Admin', 'CEO', 'Manager', 'HR', 'VP', 'Employee', 'Viewer',
  'Receiving Staff', 'Warehouse Manager', 'Accounts Officer', 'Brand Rep', 'Finance Approver'
]

// System-admin roles sit outside the org chart: no department, no reporting
// manager, and their role isn't reassigned inline from this table.
const SYSTEM_ADMIN_ROLES = new Set(['Admin'])

// Manager-tier roles get the brand badge; Admin gets violet; everyone else gray.
const MANAGER_TIER_ROLES = new Set(['CEO', 'Manager', 'HR', 'VP'])
const roleTone = (roleName) => {
  if (roleName === 'Admin') return 'violet'
  if (MANAGER_TIER_ROLES.has(roleName)) return 'brand'
  return 'gray'
}

const sortRoles = (roles) => {
  const indexed = roles.map((r) => ({
    r,
    idx: ROLE_ORDER.indexOf(r.name)
  }))
  indexed.sort((a, b) => {
    if (a.idx === -1 && b.idx === -1) return a.r.name.localeCompare(b.r.name)
    if (a.idx === -1) return 1
    if (b.idx === -1) return -1
    return a.idx - b.idx
  })
  return indexed.map(({ r }) => r)
}

const formatLastLogin = (value) => {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function FormError({ children }) {
  if (!children) return null
  return (
    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
      <IconAlert className="w-4 h-4 shrink-0 mt-px" />
      <span>{children}</span>
    </div>
  )
}

// ---------- create-user dialog ------------------------------------------

function CreateUserDialog({ roles, managers, hrPeople, seatQuota, onClose, onCreated }) {
  const sortedRoles = useMemo(() => sortRoles(roles), [roles])
  const defaultRoleId =
    sortedRoles.find((r) => r.name === 'Employee')?._id ||
    sortedRoles[0]?._id ||
    ''

  const [form, setForm] = useState({
    name: '',
    email: '',
    department: DEPARTMENTS[0],
    roleId: defaultRoleId,
    managerId: '',
    hrId: '',
    password: ''
  })
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
    setError('')
  }

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
    let out = ''
    for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)]
    setForm((p) => ({ ...p, password: out }))
    setShowPassword(true)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // Re-checked on submit in case the last free seat was taken while this
    // dialog sat open.
    if (seatQuota?.atLimit) {
      setError(seatQuota.blockedMessage)
      return
    }
    if (!form.name.trim() || !form.email.trim()) {
      setError('Name and email are required')
      return
    }
    if (!form.roleId) {
      setError('Pick a role for this user')
      return
    }
    if (!form.password || form.password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        department: form.department,
        roleId: form.roleId,
        managerId: form.managerId || undefined,
        hrId: form.hrId || undefined,
        password: form.password
      }
      const data = await api.post('/api/users', payload)
      onCreated(data.user)
    } catch (err) {
      setError(err.message || 'Failed to create user')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Invite a user"
      subtitle="You set the role, department and initial password. Share the credentials with the user."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="create-user-form" loading={submitting}>
            Create user
          </Button>
        </>
      }
    >
      <form id="create-user-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormError>{error}</FormError>

        <Field label="Full name" required>
          <Input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Arjun Kumar"
          />
        </Field>

        <Field label="Work email" required>
          <Input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="arjun@company.com"
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Role" required>
            <Select name="roleId" value={form.roleId} onChange={handleChange}>
              {sortedRoles.map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Department">
            <Select name="department" value={form.department} onChange={handleChange}>
              {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
            </Select>
          </Field>
        </div>

        <Field
          label="Reporting manager"
          hint="Who this person reports to. You can change it later from the table."
        >
          <Select name="managerId" value={form.managerId} onChange={handleChange}>
            <option value="">— No manager —</option>
            {(managers || []).map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}{m.department ? ` · ${m.department}` : ''}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="HR partner"
          hint={
            (hrPeople || []).length === 0
              ? 'No HR-role users yet — create one to assign HR partners.'
              : 'The HR person responsible for this user.'
          }
        >
          <Select name="hrId" value={form.hrId} onChange={handleChange}>
            <option value="">— No HR —</option>
            {(hrPeople || []).map((h) => (
              <option key={h._id} value={h._id}>
                {h.name}{h.department ? ` · ${h.department}` : ''}
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold text-gray-700">
              Initial password <span className="text-red-500">*</span>
            </span>
            <button
              type="button"
              onClick={generatePassword}
              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 transition"
            >
              Generate
            </button>
          </div>
          <div className="relative">
            <Input
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={handleChange}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              className="pr-16"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-[11px] font-semibold text-gray-500 hover:text-gray-700 transition"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Share this password securely. The user can change it after their first login.
          </p>
        </div>
      </form>
    </Modal>
  )
}

// ---------- edit-user dialog --------------------------------------------

function EditUserDialog({ user, roles, managers, hrPeople, isSelf, onClose, onSaved }) {
  const sortedRoles = useMemo(() => sortRoles(roles || []), [roles])
  // System admins (Admin) sit outside the org chart: no department, manager or
  // HR partner, and their role is managed separately. You also can't change
  // your own role.
  const orgExempt = SYSTEM_ADMIN_ROLES.has(user.role?.name)
  const roleLocked = orgExempt || isSelf

  const [form, setForm] = useState({
    name: user.name || '',
    email: user.email || '',
    password: '',
    roleId: user.role?._id || '',
    department: user.department || DEPARTMENTS[0],
    managerId: user.managerId || '',
    hrId: user.hrId || ''
  })
  const [showPw, setShowPw] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    const email = form.email.trim().toLowerCase()
    const password = form.password
    if (!name) { setError('Name is required'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address')
      return
    }
    if (password && password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    setSubmitting(true)
    try {
      // Role has a dedicated endpoint; skip it when locked or unchanged.
      if (!roleLocked && form.roleId && form.roleId !== (user.role?._id || '')) {
        await api.post(`/api/users/${user._id}/assign-role`, { roleId: form.roleId })
      }
      const payload = { name, email }
      if (password) payload.password = password
      if (!orgExempt) {
        payload.department = form.department
        payload.managerId = form.managerId || null
        payload.hrId = form.hrId || null
      }
      const data = await api.put(`/api/users/${user._id}`, payload)
      onSaved(data.user)
    } catch (err) {
      setError(err.message || 'Failed to update user')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit user"
      subtitle="Update name, email, role, department, manager & HR partner, or reset the password."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="edit-user-form" loading={submitting}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-user-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormError>{error}</FormError>

        <Field label="Full name" required>
          <Input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Arjun Kumar"
          />
        </Field>

        <Field
          label="Work email"
          required
          hint="The user signs in with this email — changing it updates their login."
        >
          <Input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="arjun@company.com"
            autoComplete="off"
          />
        </Field>

        {orgExempt ? (
          <>
            <Field label="Role">
              <Select
                name="roleId"
                value={form.roleId}
                onChange={handleChange}
                disabled
                title="System admin roles are managed separately"
              >
                {sortedRoles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
              </Select>
            </Field>
            <div className="flex items-start gap-2 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-500">
              <IconShield className="w-4 h-4 shrink-0 mt-px text-gray-400" />
              <span>System admins sit outside the org chart, so they have no department, reporting manager or HR partner.</span>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Role">
                <Select
                  name="roleId"
                  value={form.roleId}
                  onChange={handleChange}
                  disabled={isSelf}
                  title={isSelf ? "You can't change your own role" : ''}
                >
                  {sortedRoles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
                </Select>
              </Field>
              <Field label="Department">
                <Select name="department" value={form.department} onChange={handleChange}>
                  {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                </Select>
              </Field>
            </div>

            <Field label="Reporting manager">
              <Select name="managerId" value={form.managerId} onChange={handleChange}>
                <option value="">— No manager —</option>
                {(managers || []).filter((m) => m._id !== user._id).map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name}{m.department ? ` · ${m.department}` : ''}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="HR partner"
              hint={
                (hrPeople || []).length === 0
                  ? 'No HR-role users yet — create one to assign HR partners.'
                  : 'The HR person who handles this user’s people processes.'
              }
            >
              <Select name="hrId" value={form.hrId} onChange={handleChange}>
                <option value="">— No HR —</option>
                {(hrPeople || []).filter((h) => h._id !== user._id).map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.name}{h.department ? ` · ${h.department}` : ''}
                  </option>
                ))}
              </Select>
            </Field>
          </>
        )}

        <div>
          <span className="block text-xs font-semibold text-gray-700 mb-1.5">New password</span>
          <div className="relative">
            <Input
              name="password"
              type={showPw ? 'text' : 'password'}
              value={form.password}
              onChange={handleChange}
              placeholder="Leave blank to keep current"
              autoComplete="new-password"
              className="pr-14"
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              tabIndex={-1}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 px-1 transition"
            >
              {showPw ? 'Hide' : 'Show'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Optional — sets a new sign-in password (min 6 characters). Leave blank to keep the current one.
          </p>
        </div>
      </form>
    </Modal>
  )
}

// ---------- view-user dialog (read-only) --------------------------------

function Detail({ label, value, children, mono = false }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold text-gray-400 dark:text-slate-500 uppercase tracking-wider">{label}</dt>
      <dd className={`mt-0.5 text-sm text-gray-800 dark:text-slate-100 ${mono ? 'font-mono text-xs break-all' : 'break-words'}`}>
        {children ?? value}
      </dd>
    </div>
  )
}

function ViewUserDialog({ user, onClose }) {
  const joined = formatLastLogin(user.createdAt)
  const lastLogin = formatLastLogin(user.lastLogin)
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={
        <span className="flex items-center gap-2 flex-wrap">
          <span>{user.name}</span>
          {user.role?.name && <Badge tone={roleTone(user.role.name)}>{user.role.name}</Badge>}
        </span>
      }
      subtitle={user.email}
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <Detail label="Full name" value={user.name} />
        <Detail label="Email address" value={user.email} />
        <Detail label="Role" value={user.role?.name || '—'} />
        <Detail label="Department" value={user.department || '—'} />
        <Detail label="Status">
          <StatusBadge status={user.isActive ? 'Active' : 'Deactivated'} />
        </Detail>
        <Detail label="Last login">
          {lastLogin || <span className="text-gray-400 dark:text-slate-500">Never</span>}
        </Detail>
        {joined && <Detail label="Date joined" value={joined} />}
        {user._id && <Detail label="User ID" value={user._id} mono />}
      </dl>
    </Modal>
  )
}

// ---------- page --------------------------------------------------------

function AdminPanel() {
  const me = useUser()

  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All roles')
  const [deptFilter, setDeptFilter] = useState('All departments')
  const [createOpen, setCreateOpen] = useState(false)
  const [viewUser, setViewUser] = useState(null)
  const [editUser, setEditUser] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [busy, setBusy] = useState({}) // { [userId]: 'role' | 'department' | 'deactivate' | 'delete' }
  const [feedback, setFeedback] = useState('')

  const isAdmin = canManageUsers(me)

  // Every account holds a licensed seat, so the plan's user allowance caps how
  // many people can be invited into the workspace.
  const seatQuota = useQuota('users', users.length)

  // ---------- load ----------
  const loadUsers = async () => {
    try {
      const data = await api.get('/api/users?limit=100')
      setUsers(data.users || [])
    } catch (e) {
      setError(e.message || 'Failed to load users')
    }
  }

  const loadRoles = async () => {
    try {
      const data = await api.get('/api/roles')
      setRoles(data.roles || [])
    } catch {
      // Roles are required for the dropdowns. Show a quiet hint instead of
      // a blocking error so the rest of the page still works for browsing.
      setRoles([])
    }
  }

  useEffect(() => {
    // Non-admins never reach the admin UI (the gate below renders instead),
    // so the loading flag only matters on the admin path.
    if (!isAdmin) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch kickoff; state updates land after the request resolves
    Promise.all([loadUsers(), loadRoles()]).finally(() => setLoading(false))
  }, [isAdmin])

  // ---------- mutations ----------

  const setBusyKey = (id, key) => setBusy((b) => ({ ...b, [id]: key }))
  const clearBusy = (id) => setBusy((b) => {
    const next = { ...b }
    delete next[id]
    return next
  })

  // Role, department, manager and HR partner are all edited from the Edit user
  // dialog (see EditUserDialog) rather than inline in the table.

  const handleToggleActive = async (user) => {
    if (user._id === me?._id) {
      setError('You cannot deactivate your own account.')
      return
    }
    setBusyKey(user._id, 'deactivate')
    setError('')
    try {
      if (user.isActive) {
        await api.delete(`/api/users/${user._id}`)
        setFeedback(`Deactivated ${user.name}.`)
      } else {
        await api.put(`/api/users/${user._id}`, { isActive: true })
        setFeedback(`Reactivated ${user.name}.`)
      }
      await loadUsers()
    } catch (e) {
      setError(e.message || 'Failed to update user')
    } finally {
      clearBusy(user._id)
    }
  }

  // Deletion is a two-step flow: the row button stages the user, then the
  // ConfirmModal runs the same permanent-delete call the old window.confirm
  // path used.
  const requestDelete = (user) => {
    if (user._id === me?._id) {
      setError('You cannot delete your own account.')
      return
    }
    setDeleteTarget(user)
  }

  const confirmDelete = async () => {
    const user = deleteTarget
    if (!user) return
    setBusyKey(user._id, 'delete')
    setError('')
    try {
      await api.delete(`/api/users/${user._id}/permanent`)
      setFeedback(`Permanently deleted ${user.name}.`)
      await loadUsers()
    } catch (e) {
      setError(e.message || 'Failed to delete user')
    } finally {
      clearBusy(user._id)
      setDeleteTarget(null)
    }
  }

  const handleCreated = (user) => {
    setCreateOpen(false)
    setFeedback(`Created ${user.name} (${user.role?.name || 'no role'}). They can log in with the password you set.`)
    loadUsers()
  }

  // ---------- derived ----------

  // Candidate managers: active users with a leadership role, sorted by name.
  const MANAGER_ROLES = new Set(['Admin', 'CEO', 'Manager', 'HR', 'VP'])
  const managerOptions = useMemo(() => {
    return users
      .filter((u) => u.isActive !== false && MANAGER_ROLES.has(u.role?.name))
      .sort((a, b) => a.name.localeCompare(b.name))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users])

  // HR partners: active users who hold the HR role.
  const hrOptions = useMemo(() => {
    return users
      .filter((u) => u.isActive !== false && u.role?.name === 'HR')
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [users])

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        !search.trim() ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(search.toLowerCase())
      const matchesRole = roleFilter === 'All roles' || u.role?.name === roleFilter
      const matchesDept = deptFilter === 'All departments' || u.department === deptFilter
      return matchesSearch && matchesRole && matchesDept
    })
  }, [users, search, roleFilter, deptFilter])

  // Client-side pagination (all users are fetched up front).
  const [page, setPage] = useState(1)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset to page 1 when the filtered set changes
  useEffect(() => { setPage(1) }, [search, roleFilter, deptFilter])
  const pageUsers = useMemo(() => filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE), [filtered, page])

  // Display-only summary numbers, derived from the already-fetched list.
  const stats = useMemo(() => {
    const active = users.filter((u) => u.isActive !== false).length
    return {
      total: users.length,
      active,
      admins: users.filter((u) => u.role?.name === 'Admin').length,
      deactivated: users.length - active,
    }
  }, [users])

  // ---------- gates ----------

  if (!me) return null

  if (!isAdmin) {
    return (
      <AppShell title="User Management">
        <div className="max-w-lg mx-auto mt-8">
          <EmptyState
            icon={IconShield}
            title="Admins only"
            message="You need an Admin role to manage users. Contact your workspace administrator if you believe you should have access."
          />
        </div>
      </AppShell>
    )
  }

  const openCreate = () => {
    if (seatQuota.atLimit) {
      toast.error(seatQuota.blockedMessage)
      return
    }
    setCreateOpen(true)
  }

  const actions = (
    <Button
      icon={IconPlus}
      onClick={openCreate}
      disabled={roles.length === 0}
      title={
        roles.length === 0
          ? 'Role catalogue is empty — seed roles first'
          : seatQuota.atLimit ? seatQuota.blockedMessage : undefined
      }
    >
      Invite user
    </Button>
  )

  const showLastLogin = users.some((u) => u.lastLogin)

  const columns = [
    {
      key: 'user',
      label: 'User',
      render: (u) => {
        const isMe = u._id === me._id
        return (
          <p className="font-medium text-gray-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="truncate">{u.name}</span>
            {isMe && <Badge tone="brand">You</Badge>}
            {u.isProtected && (
              <span title="Protected system account"><Badge tone="amber">Locked</Badge></span>
            )}
          </p>
        )
      },
    },
    {
      key: 'role',
      label: 'Role',
      render: (u) => (
        u.role?.name
          ? <Badge tone={roleTone(u.role.name)}>{u.role.name}</Badge>
          : <span className="text-gray-400">—</span>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      cellClassName: 'text-xs text-gray-500',
      render: (u) => u.department || <span className="text-gray-300">—</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (u) => <StatusBadge status={u.isActive ? 'Active' : 'Deactivated'} />,
    },
    ...(showLastLogin
      ? [{
          key: 'lastLogin',
          label: 'Last login',
          cellClassName: 'text-xs text-gray-500 whitespace-nowrap',
          render: (u) => formatLastLogin(u.lastLogin) || <span className="text-gray-300">Never</span>,
        }]
      : []),
    {
      key: 'actions',
      label: <span className="sr-only">Actions</span>,
      className: 'text-right',
      cellClassName: 'text-right',
      render: (u) => {
        const isMe = u._id === me._id
        const userBusy = busy[u._id]
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="xs"
              icon={IconEye}
              onClick={() => setViewUser(u)}
              title="View user details"
              aria-label={`View ${u.name} details`}
            />
            <Button
              variant="ghost"
              size="xs"
              icon={IconEdit}
              onClick={() => setEditUser(u)}
              disabled={!!userBusy || u.isProtected}
              title={u.isProtected ? 'Protected account — cannot be edited' : 'Edit details, role & org placement'}
              aria-label={`Edit ${u.name}`}
            />
            <Button
              variant="ghost"
              size="xs"
              icon={u.isActive ? IconClose : IconCheck}
              loading={userBusy === 'deactivate'}
              onClick={() => handleToggleActive(u)}
              disabled={isMe || !!userBusy || u.isProtected}
              title={
                isMe
                  ? 'You cannot deactivate yourself'
                  : u.isProtected
                    ? 'Protected account — cannot be deactivated'
                    : u.isActive ? 'Deactivate user' : 'Reactivate user'
              }
              aria-label={u.isActive ? `Deactivate ${u.name}` : `Reactivate ${u.name}`}
            />
            <Button
              variant="dangerGhost"
              size="xs"
              icon={IconTrash}
              loading={userBusy === 'delete'}
              onClick={() => requestDelete(u)}
              disabled={isMe || !!userBusy || u.isProtected}
              title={
                isMe
                  ? 'You cannot delete yourself'
                  : u.isProtected
                    ? 'Protected account — cannot be deleted'
                    : 'Permanently delete user'
              }
              aria-label={`Delete ${u.name}`}
            />
          </div>
        )
      },
    },
  ]

  return (
    <AppShell
      title="User Management"
      subtitle={`${users.length} ${users.length === 1 ? 'user' : 'users'} in your workspace`}
      actions={actions}
    >
      {feedback && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 animate-fade-in">
          <IconCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 animate-fade-in">
          <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {roles.length === 0 && !loading && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 animate-fade-in">
          <IconAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Role catalogue is empty. Run <code className="font-mono text-xs">npm run seed</code> on the
            server to create the default roles, then refresh this page.
          </span>
        </div>
      )}

      {!loading && <QuotaNotice quota={seatQuota} />}

      {/* Summary stats — purely derived from the fetched list */}
      {loading ? (
        <SkeletonCards count={4} className="mb-5" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-5 animate-slide-up">
          <StatCard
            label="Total users"
            value={stats.total}
            icon={IconUsers}
            iconClass="bg-indigo-50 text-indigo-600"
          />
          <StatCard
            label="Active"
            value={stats.active}
            icon={IconCheck}
            iconClass="bg-emerald-50 text-emerald-600"
          />
          <StatCard
            label="Admins"
            value={stats.admins}
            icon={IconShield}
            iconClass="bg-violet-50 text-violet-600"
          />
          <StatCard
            label="Deactivated"
            value={stats.deactivated}
            icon={IconUser}
            iconClass="bg-gray-100 text-gray-500"
          />
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center mb-4">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email…"
          className="flex-1 sm:max-w-xs"
        />
        <Select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="sm:w-44"
          aria-label="Filter by role"
        >
          <option>All roles</option>
          {roles.map((r) => <option key={r._id}>{r.name}</option>)}
        </Select>
        <Select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="sm:w-48"
          aria-label="Filter by department"
        >
          <option>All departments</option>
          {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
        </Select>
      </div>

      {loading ? (
        <SkeletonRows rows={6} />
      ) : (
        <>
        <Table
          columns={columns}
          rows={pageUsers}
          rowKey={(u) => u._id}
          empty={
            users.length === 0 ? (
              <EmptyState
                icon={IconUsers}
                title="No users yet"
                message="Invite your first teammate to get started. They'll be able to log in with the password you set."
                action={
                  <Button
                    icon={IconPlus}
                    size="sm"
                    onClick={openCreate}
                    disabled={roles.length === 0}
                  >
                    Invite user
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={IconUsers}
                title="No matching users"
                message="No users match your current search or filters. Try adjusting them."
              />
            )
          }
        />
        <Pagination totalItems={filtered.length} itemsPerPage={PER_PAGE} currentPage={page} onPageChange={setPage} />
        </>
      )}

      {createOpen && (
        <CreateUserDialog
          roles={roles}
          managers={managerOptions}
          hrPeople={hrOptions}
          seatQuota={seatQuota}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      )}

      {viewUser && (
        <ViewUserDialog user={viewUser} onClose={() => setViewUser(null)} />
      )}

      {editUser && (
        <EditUserDialog
          user={editUser}
          roles={roles}
          managers={managerOptions}
          hrPeople={hrOptions}
          isSelf={editUser._id === me._id}
          onClose={() => setEditUser(null)}
          onSaved={(updated) => {
            setEditUser(null)
            setFeedback(`Updated ${updated.name}'s details.`)
            loadUsers()
          }}
        />
      )}

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        danger
        loading={!!deleteTarget && busy[deleteTarget._id] === 'delete'}
        title="Permanently delete user"
        confirmLabel="Delete permanently"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name} (${deleteTarget.email})? This removes the account from the database and cannot be undone. Anyone who reports to them — or has them set as HR partner — will be detached.`
            : ''
        }
      />
    </AppShell>
  )
}

export default AdminPanel
