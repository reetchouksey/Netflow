// config/rbac.js
// Central Role-Based Access Control registry — the single source of truth
// for "who can do what" across the entire frontend.
//
// Three access tiers map onto the backend Role enum:
//   ADMIN    → full platform control (users, roles, settings, audit, all data)
//   MANAGER  → team-level: builders/approvers with analytics + reports
//   EMPLOYEE → personal workspace only (own tasks, requests, profile)
//
// Every route, nav item, widget, and action asks this module for permission
// instead of hardcoding role names. The backend enforces the same rules via
// roleGuard middleware — these checks only shape the UI.

export const TIERS = Object.freeze({
  PLATFORM: 'platform',
  ADMIN: 'admin',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
})

// Backend Role.name enum → access tier.
const ROLE_TIER = Object.freeze({
  'Platform Super Admin': TIERS.PLATFORM,
  Admin: TIERS.ADMIN,
  CEO: TIERS.MANAGER,
  Manager: TIERS.MANAGER,
  HR: TIERS.MANAGER,
  VP: TIERS.MANAGER,
  Employee: TIERS.EMPLOYEE,
  Viewer: TIERS.EMPLOYEE,
  'Receiving Staff': TIERS.EMPLOYEE,
  'Warehouse Manager': TIERS.EMPLOYEE,
  'Accounts Officer': TIERS.EMPLOYEE,
  'Brand Rep': TIERS.EMPLOYEE,
  'Finance Approver': TIERS.EMPLOYEE,
})

// Permission catalog. Add new capabilities here, then reference them from
// routes/nav/components — never check role names directly in UI code.
export const PERMISSIONS = Object.freeze({
  // Everyone
  VIEW_DASHBOARD: 'dashboard:view',
  VIEW_TASKS: 'tasks:view',
  VIEW_FORMS: 'forms:view',
  SUBMIT_FORMS: 'forms:submit',
  VIEW_NOTIFICATIONS: 'notifications:view',
  VIEW_PROFILE: 'profile:view',

  // Manager tier and above
  APPROVE_TASKS: 'tasks:approve',
  CREATE_FORMS: 'forms:create',
  VIEW_FORM_RESPONSES: 'forms:responses',
  VIEW_WORKFLOWS: 'workflows:view',
  CREATE_WORKFLOWS: 'workflows:create',
  VIEW_ANALYTICS: 'analytics:view',
  VIEW_REPORTS: 'reports:view',
  VIEW_APPROVAL_ROUTING: 'routing:view',

  // Admin only
  EDIT_FORMS: 'forms:edit',
  EDIT_WORKFLOWS: 'workflows:edit',
  MANAGE_USERS: 'users:manage',
  MANAGE_ROLES: 'roles:manage',
  MANAGE_SETTINGS: 'settings:manage',
  VIEW_AUDIT_LOGS: 'audit:view',

  // Platform tier only — tenant oversight above any single organization.
  VIEW_PLATFORM: 'platform:view',
  MANAGE_ORGANIZATIONS: 'organizations:manage',
  MANAGE_PLANS: 'plans:manage',
  MANAGE_BILLING: 'billing:manage',
})

const EMPLOYEE_PERMISSIONS = [
  PERMISSIONS.VIEW_DASHBOARD,
  PERMISSIONS.VIEW_TASKS,
  PERMISSIONS.VIEW_FORMS,
  PERMISSIONS.SUBMIT_FORMS,
  PERMISSIONS.VIEW_NOTIFICATIONS,
  PERMISSIONS.VIEW_PROFILE,
]

const MANAGER_PERMISSIONS = [
  ...EMPLOYEE_PERMISSIONS,
  PERMISSIONS.APPROVE_TASKS,
  PERMISSIONS.CREATE_FORMS,
  PERMISSIONS.VIEW_FORM_RESPONSES,
  PERMISSIONS.VIEW_WORKFLOWS,
  PERMISSIONS.CREATE_WORKFLOWS,
  // Managers build workflows, so they can also edit them (incl. reopening
  // their own drafts). Matches the backend, which lets all builder roles PUT.
  PERMISSIONS.EDIT_WORKFLOWS,
  PERMISSIONS.VIEW_ANALYTICS,
  PERMISSIONS.VIEW_REPORTS,
  PERMISSIONS.VIEW_APPROVAL_ROUTING,
]

const ADMIN_PERMISSIONS = [
  ...MANAGER_PERMISSIONS,
  PERMISSIONS.EDIT_FORMS,
  PERMISSIONS.EDIT_WORKFLOWS,
  PERMISSIONS.MANAGE_USERS,
  PERMISSIONS.MANAGE_ROLES,
  PERMISSIONS.MANAGE_SETTINGS,
  PERMISSIONS.VIEW_AUDIT_LOGS,
]

// The platform tier is deliberately NOT a superset of Admin: it operates above
// individual organizations, so it gets tenant oversight instead of the
// org-level workspace (tasks, forms, workflows, user administration).
const PLATFORM_PERMISSIONS = [
  PERMISSIONS.VIEW_DASHBOARD,
  PERMISSIONS.VIEW_NOTIFICATIONS,
  PERMISSIONS.VIEW_PROFILE,
  PERMISSIONS.VIEW_PLATFORM,
  PERMISSIONS.MANAGE_ORGANIZATIONS,
  PERMISSIONS.MANAGE_PLANS,
  PERMISSIONS.MANAGE_BILLING,
]

const TIER_PERMISSIONS = Object.freeze({
  [TIERS.PLATFORM]: new Set(PLATFORM_PERMISSIONS),
  [TIERS.ADMIN]: new Set(ADMIN_PERMISSIONS),
  [TIERS.MANAGER]: new Set(MANAGER_PERMISSIONS),
  [TIERS.EMPLOYEE]: new Set(EMPLOYEE_PERMISSIONS),
})

// Viewers are read-only: strip mutation permissions from the employee set.
const VIEWER_PERMISSIONS = new Set(
  EMPLOYEE_PERMISSIONS.filter((p) => p !== PERMISSIONS.SUBMIT_FORMS)
)

// ---------------------------------------------------------------------------

export const roleName = (user) => user?.role?.name || null

export function getTier(user) {
  return ROLE_TIER[roleName(user)] || TIERS.EMPLOYEE
}

export function getPermissions(user) {
  if (roleName(user) === 'Viewer') return VIEWER_PERMISSIONS
  return TIER_PERMISSIONS[getTier(user)] || TIER_PERMISSIONS[TIERS.EMPLOYEE]
}

export function hasPermission(user, permission) {
  if (!user) return false
  if (!permission) return true
  return getPermissions(user).has(permission)
}

export function hasAnyPermission(user, permissions = []) {
  return permissions.some((p) => hasPermission(user, p))
}

export const isPlatformAdmin = (user) => getTier(user) === TIERS.PLATFORM
export const isAdmin = (user) => getTier(user) === TIERS.ADMIN
export const isManager = (user) => getTier(user) === TIERS.MANAGER
export const isEmployee = (user) => getTier(user) === TIERS.EMPLOYEE

export const TIER_LABELS = Object.freeze({
  [TIERS.PLATFORM]: 'Platform Super Admin',
  [TIERS.ADMIN]: 'Administrator',
  [TIERS.MANAGER]: 'Manager',
  [TIERS.EMPLOYEE]: 'Employee',
})
