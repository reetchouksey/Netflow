// themeStore.js
// Tiny external store for the app color theme ('light' | 'dark'). The chosen
// theme is persisted to localStorage and applied by toggling the `.dark` class
// on <html> (Tailwind v4 class-based dark mode). Import this module early
// (main.jsx) so the theme is applied before first paint — no flash.

import { useSyncExternalStore } from 'react'

const KEY = 'fs.theme'
const listeners = new Set()
let theme = 'light'

function applyClass(t) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', t === 'dark')
}

function readInitial() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch { /* storage unavailable */ }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

// Apply immediately on module load.
theme = readInitial()
applyClass(theme)

export const themeStore = {
  get: () => theme,
  set(next) {
    if (next !== 'dark' && next !== 'light') return
    theme = next
    try { localStorage.setItem(KEY, next) } catch { /* storage unavailable */ }
    applyClass(next)
    for (const l of listeners) l()
  },
  toggle() {
    themeStore.set(theme === 'dark' ? 'light' : 'dark')
  },
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

export function useTheme() {
  const value = useSyncExternalStore(themeStore.subscribe, themeStore.get, () => 'light')
  return { theme: value, setTheme: themeStore.set, toggleTheme: themeStore.toggle }
}
