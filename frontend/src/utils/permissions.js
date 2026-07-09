// utils/permissions.js
// Thin compatibility layer over the central RBAC registry (config/rbac.js).
// Existing pages import these named helpers; new code should prefer
// `hasPermission(user, PERMISSIONS.X)` or the `usePermissions()` hook.

import { PERMISSIONS, hasPermission, roleName } from '../config/rbac'

export { PERMISSIONS, hasPermission }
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
