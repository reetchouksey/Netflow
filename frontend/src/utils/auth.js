// M1 - Phase 2 - utils/auth.js
// Auth state: who's logged in. Subscribed by Sidebar + route guards.

import { useSyncExternalStore } from 'react'
import {
  api,
  setToken,
  clearToken,
  getStoredUser,
  setStoredUser
} from './api'

let currentUser = getStoredUser()
const listeners = new Set()
const emit = () => { for (const l of listeners) l() }

export const authStore = {
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot() {
    return currentUser
  },
  async login(email, password) {
    const data = await api.post('/api/auth/login', { email, password }, { skipAuthRedirect: true })
    setToken(data.token)
    setStoredUser(data.user)
    currentUser = data.user
    emit()
    return data.user
  },
  async register(payload) {
    const data = await api.post('/api/auth/register', payload, { skipAuthRedirect: true })
    setToken(data.token)
    setStoredUser(data.user)
    currentUser = data.user
    emit()
    return data.user
  },
  async logout() {
    try { await api.post('/api/auth/logout') } catch { /* ignore */ }
    clearToken()
    currentUser = null
    emit()
  },
  async refresh() {
    try {
      const data = await api.get('/api/auth/me', { skipAuthRedirect: true })
      setStoredUser(data.user)
      currentUser = data.user
      emit()
      return data.user
    } catch {
      clearToken()
      currentUser = null
      emit()
      return null
    }
  },
  // Replace the cached user (e.g. after the Profile page fetches the fresh,
  // authoritative record for the current token, or after a self-update). Keeps
  // the sidebar, top bar and RBAC in lockstep with the logged-in account.
  setUser(user) {
    setStoredUser(user)
    currentUser = user
    emit()
  }
}

// Cross-tab synchronisation. localStorage is shared across tabs of the same
// origin, so if the user logs in/out (or as someone else) in another tab, this
// tab's in-memory `currentUser` would otherwise go stale and diverge from the
// active token. React to storage events to stay authoritative.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'flowsphere_token') {
      if (!e.newValue) {
        // Signed out in another tab.
        currentUser = null
        emit()
      } else {
        // A different token is now active — reload the matching user.
        authStore.refresh()
      }
    } else if (e.key === 'flowsphere_user') {
      try {
        currentUser = e.newValue ? JSON.parse(e.newValue) : null
      } catch {
        currentUser = null
      }
      emit()
    }
  })
}

export function useUser() {
  return useSyncExternalStore(
    authStore.subscribe,
    authStore.getSnapshot,
    authStore.getSnapshot
  )
}

export const initials = (name) => {
  if (!name) return '?'
  const parts = String(name).trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const ROLE_LABELS = {
  'Platform Super Admin': 'Platform Super Admin',
  Admin: 'Workflow Admin',
  Manager: 'Manager',
  HR: 'HR',
  VP: 'VP',
  CEO: 'CEO',
  Employee: 'Employee',
  Viewer: 'Viewer',
  'Receiving Staff':   'Receiving Staff',
  'Warehouse Manager': 'Warehouse Manager',
  'Accounts Officer':  'Accounts Officer',
  'Brand Rep':         'Brand Rep',
  'Finance Approver':  'Finance Approver',
}

export const DEPARTMENTS = ['HR', 'Finance', 'IT', 'Operations', 'Sales', 'Legal', 'Warehouse', 'Accounts']
