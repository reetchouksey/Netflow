// RaiseTicketButton.jsx
// Top-bar entry point to the support-ticket form. Self-gating: the Platform
// Super Admin runs the platform itself and has no one to raise tickets with,
// so the button renders nothing for that tier. Every other role sees it on
// every page, since it lives in the shared AppShell.

import { useState } from 'react'
import { LifeBuoy } from 'lucide-react'
import { useUser } from '../utils/auth'
import { isPlatformAdmin } from '../config/rbac'
import RaiseTicketModal from './RaiseTicketModal'

export default function RaiseTicketButton() {
  const user = useUser()
  const [open, setOpen] = useState(false)

  if (!user || isPlatformAdmin(user)) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Raise a support ticket"
        className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[14px] border border-gray-200 dark:border-white/10 text-sm font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-gray-900 dark:hover:text-slate-100 transition"
      >
        <LifeBuoy className="w-4 h-4" />
        Raise Ticket
      </button>

      {/* Mobile: icon-only, mirroring the compact New Request affordance */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Raise a support ticket"
        className="sm:hidden w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-white/10 transition"
      >
        <LifeBuoy className="w-[18px] h-[18px]" />
      </button>

      {open && <RaiseTicketModal open onClose={() => setOpen(false)} />}
    </>
  )
}
