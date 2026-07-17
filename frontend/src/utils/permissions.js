// utils/permissions.js
// Thin compatibility layer over the central RBAC registry (config/rbac.js).
// Existing pages import these named helpers; new code should prefer
// `hasPermission(user, PERMISSIONS.X)` or the `usePermissions()` hook.

import { PERMISSIONS, hasPermission, roleName, isAdmin, isManager, isEmployee } from '../config/rbac'

export { PERMISSIONS, hasPermission, isAdmin, isManager, isEmployee }
export { usePermissions } from '../hooks/usePermissions'

export const canCreateForm = (user) => hasPermission(user, PERMISSIONS.CREATE_FORMS)
export const canCreateWorkflow = (user) => hasPermission(user, PERMISSIONS.CREATE_WORKFLOWS)

export const canEditWorkflow = (user) => hasPermission(user, PERMISSIONS.EDIT_WORKFLOWS)
export const canEditForm = (user) => hasPermission(user, PERMISSIONS.EDIT_FORMS)

export const canManageUsers = (user) => hasPermission(user, PERMISSIONS.MANAGE_USERS)

export const canViewReports = (user) => hasPermission(user, PERMISSIONS.VIEW_REPORTS)

export const canSubmitForms = (user) => hasPermission(user, PERMISSIONS.SUBMIT_FORMS)

export const isViewer = (user) => roleName(user) === 'Viewer'

export const isApprover = (user) => hasPermission(user, PERMISSIONS.APPROVE_TASKS)

// ---------- department scoping --------------------------------------------
// Admin tier acts across ALL departments. The Manager tier is a "department
// manager": full visibility, but can only act on records in their own
// department. Employees don't manage these records.

// The department a builder is scoped to, or null when they see everything
// (Admins) / don't manage records (Employees). Used to pre-select filters.
export const scopedDepartment = (user) =>
  (!isAdmin(user) && isManager(user) ? user?.department || null : null)

// Can this user edit/delete/manage a record in `dept`?
// Admins: any department. Managers: only their own. Others: no.
export const canActOnDepartment = (user, dept) => {
  if (isAdmin(user)) return true
  if (isManager(user)) return !!dept && user?.department === dept
  return false
}

// The department a user's LIST VIEW is scoped to on the client.
// Admins see everything (null); everyone else (Managers, Employees) is limited to
// their own department. This is a UI-only convenience layered on top of whatever
// the API already returns — we never change the fetch or the server.
export const departmentScope = (user) => (isAdmin(user) ? null : user?.department || null)

// Reusable, testable client-side filter for the Forms list. Non-admins (Employees
// & Managers) only keep forms in their OWN department; Admins keep the full list.
// `form.category` is the adapter's alias for the backend `department` field
// (see utils/adapters.js), and `user.department` comes from the existing auth
// user — so no new API fields or endpoints are needed.
export const filterFormsByDepartment = (user, forms = []) => {
  const dept = departmentScope(user)
  if (!dept) return forms
  return forms.filter((f) => f.category === dept)
}
