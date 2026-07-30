// lib/recentEmails.js
// Addresses that have successfully signed in on this device, newest first, so
// the login form can suggest them instead of making people retype an address.
//
// Emails only, never passwords. A password kept here would sit in localStorage
// in plain text where any injected script could read every account on the
// machine; the browser's credential vault (see credentialVault.js) is the only
// place this app puts one.

const KEY = 'netflow.recentEmails.v1'

// Enough to cover the accounts one person switches between without turning the
// suggestion list into a scrolling directory.
const MAX = 5

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(raw) ? raw.filter((e) => typeof e === 'string' && e) : []
  } catch {
    return []
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // Private browsing or a full quota: suggestions just won't persist.
  }
}

export const getRecentEmails = () => read()

// Called only after the server accepts the credentials, so typos and failed
// attempts never end up being suggested back to the user.
export function rememberEmail(email) {
  const clean = String(email || '').trim().toLowerCase()
  if (!clean) return read()
  const next = [clean, ...read().filter((e) => e !== clean)].slice(0, MAX)
  write(next)
  return next
}

export function forgetEmail(email) {
  const next = read().filter((e) => e !== email)
  write(next)
  return next
}
