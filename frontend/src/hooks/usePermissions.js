// hooks/usePermissions.js
// Convenience hook: read the authenticated user's role tier + permission
// checks in one place, memoized per user.

import { useMemo } from 'react'
import { useUser } from '../utils/auth'
import {
  PERMISSIONS,
  TIERS,
  TIER_LABELS,
  getTier,
  getPermissions,
  hasPermission,
  isAdmin,
  isManager,
  isEmployee,
} from '../config/rbac'

export function usePermissions() {
  const user = useUser()
  return useMemo(() => ({
    user,
    tier: getTier(user),
    tierLabel: TIER_LABELS[getTier(user)],
    permissions: getPermissions(user),
    can: (permission) => hasPermission(user, permission),
    isAdmin: isAdmin(user),
    isManager: isManager(user),
    isEmployee: isEmployee(user),
  }), [user])
}

export { PERMISSIONS, TIERS }
