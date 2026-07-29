// App.jsx — route table + auth/permission guards.
// Every protected route declares the RBAC permission it needs; guards read
// the central registry in config/rbac.js. Pages are lazy-loaded so each
// role only downloads the code it can actually use.

import React, { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { authStore, useUser } from './utils/auth'
import { getToken } from './utils/api'
import { PERMISSIONS, hasPermission } from './config/rbac'

import Login from './pages/Login'
import Dashboard from './pages/Dashboard'

// Lazily loaded pages — code-split per route.
const AdminPanel = lazy(() => import('./pages/AdminPanel'))
const Workflows = lazy(() => import('./pages/Workflows'))
const NewWorkflow = lazy(() => import('./pages/NewWorkflow'))
const Forms = lazy(() => import('./pages/Forms'))
const NewForm = lazy(() => import('./pages/NewForm'))
const FillForm = lazy(() => import('./pages/FillForm'))
const FormResponses = lazy(() => import('./pages/FormResponses'))
const PublicForm = lazy(() => import('./pages/PublicForm'))
const TaskInbox = lazy(() => import('./pages/TaskInbox'))
const TaskDetail = lazy(() => import('./pages/TaskDetail'))
const Analytics = lazy(() => import('./pages/Analytics'))
const AuditLog = lazy(() => import('./pages/AuditLog'))
const ApprovalRouting = lazy(() => import('./pages/ApprovalRouting'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Profile = lazy(() => import('./pages/Profile'))
const RolesPermissions = lazy(() => import('./pages/RolesPermissions'))
const TeamsDepartments = lazy(() => import('./pages/TeamsDepartments'))
const HelpSupport = lazy(() => import('./pages/HelpSupport'))
const PlatformOrganizations = lazy(() => import('./pages/platform/Organizations'))
const PlatformOrganizationDetail = lazy(() => import('./pages/platform/OrganizationDetail'))
const PlatformPlans = lazy(() => import('./pages/platform/Plans'))
const PlatformBilling = lazy(() => import('./pages/platform/Billing'))

function LoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-3">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-600 flex items-center justify-center animate-pulse">
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 19V5l12 14V5" />
        </svg>
      </div>
      <div className="text-sm text-gray-500">Loading NetFlow…</div>
    </div>
  )
}

// Requires a signed-in user; optionally a specific RBAC permission. Users
// without the permission are bounced to their dashboard — the same rule the
// backend enforces via roleGuard, mirrored in the UI.
function Protected({ permission, children }) {
  const user = useUser()
  const location = useLocation()
  const token = getToken()
  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (permission && !hasPermission(user, permission)) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}

function PublicOnly({ children }) {
  const user = useUser()
  const token = getToken()
  if (token && user) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}

// Declarative route table: path → component + required permission.
const PROTECTED_ROUTES = [
  { path: '/dashboard', element: <Dashboard />, permission: PERMISSIONS.VIEW_DASHBOARD },
  { path: '/tasks', element: <TaskInbox />, permission: PERMISSIONS.VIEW_TASKS },
  { path: '/tasks/:id', element: <TaskDetail />, permission: PERMISSIONS.VIEW_TASKS },
  { path: '/forms', element: <Forms />, permission: PERMISSIONS.VIEW_FORMS },
  { path: '/forms/new', element: <NewForm />, permission: PERMISSIONS.CREATE_FORMS },
  { path: '/forms/:id/fill', element: <FillForm />, permission: PERMISSIONS.VIEW_FORMS },
  { path: '/forms/:id/responses', element: <FormResponses />, permission: PERMISSIONS.VIEW_FORM_RESPONSES },
  { path: '/forms/:id/edit', element: <NewForm />, permission: PERMISSIONS.EDIT_FORMS },
  { path: '/workflows', element: <Workflows />, permission: PERMISSIONS.VIEW_WORKFLOWS },
  { path: '/workflows/new', element: <NewWorkflow />, permission: PERMISSIONS.CREATE_WORKFLOWS },
  { path: '/workflows/:id/edit', element: <NewWorkflow />, permission: PERMISSIONS.EDIT_WORKFLOWS },
  { path: '/analytics', element: <Analytics />, permission: PERMISSIONS.VIEW_ANALYTICS },
  { path: '/approval-routing', element: <ApprovalRouting />, permission: PERMISSIONS.VIEW_APPROVAL_ROUTING },
  { path: '/audit-log', element: <AuditLog />, permission: PERMISSIONS.VIEW_AUDIT_LOGS },
  { path: '/notifications', element: <Notifications />, permission: PERMISSIONS.VIEW_NOTIFICATIONS },
  { path: '/profile', element: <Profile />, permission: PERMISSIONS.VIEW_PROFILE },
  { path: '/admin', element: <AdminPanel />, permission: PERMISSIONS.MANAGE_USERS },
  // New admin surfaces (placeholder pages for now).
  { path: '/roles', element: <RolesPermissions />, permission: PERMISSIONS.MANAGE_ROLES },
  { path: '/teams', element: <TeamsDepartments />, permission: PERMISSIONS.MANAGE_USERS },
  { path: '/help', element: <HelpSupport />, permission: PERMISSIONS.VIEW_PROFILE },
  // Platform tier — tenant oversight above any single organization.
  { path: '/platform/organizations', element: <PlatformOrganizations />, permission: PERMISSIONS.MANAGE_ORGANIZATIONS },
  { path: '/platform/organizations/:orgId', element: <PlatformOrganizationDetail />, permission: PERMISSIONS.MANAGE_ORGANIZATIONS },
  { path: '/platform/plans', element: <PlatformPlans />, permission: PERMISSIONS.MANAGE_PLANS },
  { path: '/platform/billing', element: <PlatformBilling />, permission: PERMISSIONS.MANAGE_BILLING },
]

function App() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // On boot, if we have a token try to refresh user info. This kicks invalid
    // tokens out via the /api wrapper's 401 redirect.
    const token = getToken()
    if (token) {
      authStore.refresh().finally(() => setReady(true))
    } else {
      setReady(true)
    }
  }, [])

  if (!ready) {
    return <LoadingScreen />
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />

          {/* Public, unauthenticated form link (share with non-users). */}
          <Route path="/f/:token" element={<PublicForm />} />

          {PROTECTED_ROUTES.map(({ path, element, permission }) => (
            <Route
              key={path}
              path={path}
              element={<Protected permission={permission}>{element}</Protected>}
            />
          ))}

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
