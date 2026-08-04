// config/navigation.js
// Declarative, permission-driven navigation. The sidebar renders whatever
// this function returns for the current user — nothing is hardcoded in the
// layout. Groups (and their items) with no visible content are dropped.
//
// Structure: four top-level collapsible groups. "Dashboard" is a navigable
// parent (its own page) that also expands to reveal child links; the other
// three are category groups whose header only toggles expand/collapse.

import { PERMISSIONS, hasPermission } from './rbac'
import { isApprover } from '../utils/permissions'
import {
  IconDashboard,
  IconWorkflows,
  IconTasks,
  IconForms,
  IconAnalytics,
  IconAudit,
  IconBell,
  IconUser,
  IconUsers,
  IconRouting,
  IconShield,
} from '../components/icons'

// Each item carries a `color` (hex) used for its active-state accent. Icons are
// re-mapped to Lucide in the sidebar by key; these are fallbacks.
const NAV_GROUPS = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    to: '/dashboard',
    icon: IconDashboard,
    permission: PERMISSIONS.VIEW_DASHBOARD,
    tree: true, // children rendered with a tree connector
    items: [
      {
        key: 'tasks',
        label: 'My Tasks',
        to: '/tasks',
        icon: IconTasks,
        permission: PERMISSIONS.VIEW_TASKS,
        labelFor: (u) => (isApprover(u) ? 'Tasks & Approvals' : 'My Tasks'),
        badge: 'pendingTasks',
        color: '#3B82F6',
      },
      { key: 'alerts', label: 'Notifications', to: '/notifications', icon: IconBell, permission: PERMISSIONS.VIEW_NOTIFICATIONS, badge: 'unread', color: '#F59E0B' },
      { key: 'forms', label: 'Forms', to: '/forms', icon: IconForms, permission: PERMISSIONS.VIEW_FORMS, color: '#FFB547' },
    ],
  },
  {
    key: 'workflow',
    label: 'Workflow Management',
    items: [
      { key: 'workflows', label: 'Workflows', to: '/workflows', icon: IconWorkflows, permission: PERMISSIONS.VIEW_WORKFLOWS, color: '#6366F1' },
      { key: 'routing', label: 'Approval Routing', to: '/approval-routing', icon: IconRouting, permission: PERMISSIONS.VIEW_APPROVAL_ROUTING, color: '#10B981' },
      { key: 'analytics', label: 'Analytics', to: '/analytics', icon: IconAnalytics, permission: PERMISSIONS.VIEW_ANALYTICS, color: '#58D5F7' },
    ],
  },
  {
    key: 'admin',
    label: 'Administration',
    items: [
      { key: 'users', label: 'Users', to: '/admin', icon: IconUsers, permission: PERMISSIONS.MANAGE_USERS, color: '#FF6B9D' },
      { key: 'roles', label: 'Roles & Permissions', to: '/roles', icon: IconShield, permission: PERMISSIONS.MANAGE_ROLES, color: '#8B5CF6' },
      { key: 'teams', label: 'Teams / Departments', to: '/teams', icon: IconUsers, permission: PERMISSIONS.MANAGE_USERS, color: '#0EA5E9' },
      { key: 'audit', label: 'Audit Logs', to: '/audit-log', icon: IconAudit, permission: PERMISSIONS.VIEW_AUDIT_LOGS, color: '#3B82F6' },
    ],
  },
  {
    key: 'account',
    label: 'Account',
    items: [
      { key: 'profile', label: 'Profile Settings', to: '/profile', icon: IconUser, permission: PERMISSIONS.VIEW_PROFILE, color: '#6D5DF6' },
      { key: 'help', label: 'Help & Support', to: '/help', icon: IconUser, permission: PERMISSIONS.VIEW_PROFILE, color: '#22C55E' },
    ],
  },
]

export function getNavigation(user) {
  return NAV_GROUPS
    .map((group) => ({
      ...group,
      // A navigable parent (e.g. Dashboard) shows when the user can view it.
      parentVisible: group.to ? hasPermission(user, group.permission) : false,
      items: group.items
        .filter((item) => hasPermission(user, item.permission))
        .map((item) => ({
          ...item,
          label: item.labelFor ? item.labelFor(user) : item.label,
        })),
    }))
    .filter((group) => group.parentVisible || group.items.length > 0)
}
