// config/navigation.js
// Declarative, permission-driven navigation. The sidebar renders whatever
// this function returns for the current user — nothing is hardcoded in the
// layout. Sections with no visible items are dropped automatically.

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
} from '../components/icons'

const NAV_SECTIONS = [
  {
    key: 'workspace',
    label: 'Workspace',
    items: [
      { key: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: IconDashboard, permission: PERMISSIONS.VIEW_DASHBOARD },
      {
        key: 'tasks',
        label: 'Requests',
        to: '/tasks',
        icon: IconTasks,
        permission: PERMISSIONS.VIEW_TASKS,
        labelFor: (u) => (isApprover(u) ? 'Tasks & Approvals' : 'My Requests'),
        badge: 'pendingTasks',
      },
      { key: 'forms', label: 'Forms', to: '/forms', icon: IconForms, permission: PERMISSIONS.VIEW_FORMS },
      { key: 'alerts', label: 'Notifications', to: '/notifications', icon: IconBell, permission: PERMISSIONS.VIEW_NOTIFICATIONS, badge: 'unread' },
    ],
  },
  {
    key: 'manage',
    label: 'Manage',
    items: [
      { key: 'workflows', label: 'Workflows', to: '/workflows', icon: IconWorkflows, permission: PERMISSIONS.VIEW_WORKFLOWS },
      { key: 'analytics', label: 'Analytics', to: '/analytics', icon: IconAnalytics, permission: PERMISSIONS.VIEW_ANALYTICS },
      { key: 'routing', label: 'Approval Routing', to: '/approval-routing', icon: IconRouting, permission: PERMISSIONS.VIEW_APPROVAL_ROUTING },
    ],
  },
  {
    key: 'admin',
    label: 'Administration',
    items: [
      { key: 'admin', label: 'User Management', to: '/admin', icon: IconUsers, permission: PERMISSIONS.MANAGE_USERS },
      { key: 'audit', label: 'Audit Logs', to: '/audit-log', icon: IconAudit, permission: PERMISSIONS.VIEW_AUDIT_LOGS },
    ],
  },
  {
    key: 'account',
    label: 'Account',
    items: [
      { key: 'profile', label: 'Profile & Settings', to: '/profile', icon: IconUser, permission: PERMISSIONS.VIEW_PROFILE },
    ],
  },
]

export function getNavigation(user) {
  return NAV_SECTIONS
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => hasPermission(user, item.permission))
        .map((item) => ({
          ...item,
          label: item.labelFor ? item.labelFor(user) : item.label,
        })),
    }))
    .filter((section) => section.items.length > 0)
}
