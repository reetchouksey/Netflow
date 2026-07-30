// lib/credentialVault.js
// Thin wrapper over the browser's Credential Management API, which is where the
// password for a remembered account comes from when someone picks that account
// on the login screen.
//
// The vault is the browser's own encrypted store — the same one behind its
// autofill dropdown — so the app never holds a password itself. Chromium
// browsers (Chrome, Edge) implement this; Firefox and Safari don't, so every
// call here is written to degrade into a no-op rather than throw, leaving those
// browsers with their normal autofill.

const supported = () =>
  typeof window !== 'undefined' &&
  typeof window.PasswordCredential === 'function' &&
  !!navigator.credentials

// Hands the browser the credentials that just worked, which is what prompts it
// to offer saving them and makes the account available to lookup() next time.
export async function rememberCredential(email, password) {
  if (!supported() || !email || !password) return
  try {
    await navigator.credentials.store(
      new window.PasswordCredential({ id: email, password, name: email })
    )
  } catch {
    // Declined, unsupported or blocked by policy — signing in still worked.
  }
}

// The password the vault holds for one address, or null if it can't answer
// without asking. Silent mediation deliberately: the browser already has its
// own dropdown on this field, so a second chooser popping up unbidden would be
// one prompt too many. The id check keeps a credential for a different account
// from being pasted into the form.
export async function passwordFor(email) {
  if (!supported() || !email) return null
  try {
    const credential = await navigator.credentials.get({ password: true, mediation: 'silent' })
    if (!credential || String(credential.id).toLowerCase() !== email.toLowerCase()) return null
    return credential.password || null
  } catch {
    return null
  }
}
