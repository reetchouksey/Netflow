// AppShell.jsx
// Layout for every authenticated page: permission-driven sidebar (sections
// generated from config/navigation.js), top bar with global search, quick
// actions, notifications and user menu. Nothing here is hardcoded per role —
// the RBAC registry decides what each user sees.

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { authStore, useUser, initials, ROLE_LABELS } from '../utils/auth'
import { useTasks } from '../lib/tasksStore'
import { useForms } from '../lib/formsStore'
import { useWorkflows } from '../lib/workflowsStore'
import { useUnreadCount } from '../lib/notificationsStore'
import { canCreateWorkflow } from '../utils/permissions'
import { isEmployee } from '../config/rbac'
import { getNavigation } from '../config/navigation'
import { usePermissions } from '../hooks/usePermissions'
import { IconChevronLeft, IconChevronDown, IconSearch, IconPlus, IconBell, IconLogout, IconUser, IconMenu, IconClose } from './icons'
import { Toaster } from './ui'
import NewRequestModal from './NewRequestModal'
import AssistantWidget from './AssistantWidget'

// ---------- brand mark ----------------------------------------------------

function BrandLogo({ className = 'w-9 h-9' }) {
  return (
    <div className={`${className} rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-600 flex items-center justify-center shadow-sm shrink-0`}>
      <svg viewBox="0 0 24 24" className="w-1/2 h-1/2 text-white" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 19V5l12 14V5" />
      </svg>
    </div>
  )
}

// ---------- sidebar -------------------------------------------------------

function NavLink({ item, collapsed, badgeCount, onNavigate }) {
  const { pathname } = useLocation()
  const Icon = item.icon
  const isActive = pathname === item.to || pathname.startsWith(item.to + '/')
  const showBadge = badgeCount > 0

  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={`relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-all duration-150 ${collapsed ? 'justify-center' : ''} ${
        isActive
          ? 'bg-gradient-to-r from-indigo-50 to-violet-50 text-indigo-700 shadow-[inset_0_0_0_1px_rgb(99_102_241_/_0.12)]'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      {isActive && !collapsed && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-indigo-600" />}
      <Icon className={`w-[17px] h-[17px] shrink-0 ${isActive ? 'text-indigo-600' : 'text-gray-400'}`} />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!collapsed && showBadge && (
        <span className="text-[10px] font-bold rounded-full bg-indigo-600 text-white px-1.5 py-0.5 min-w-[18px] text-center">
          {badgeCount > 99 ? '99+' : badgeCount}
        </span>
      )}
      {collapsed && showBadge && (
        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-indigo-500" title={`${badgeCount} pending`} />
      )}
    </Link>
  )
}

function SidebarContent({ user, badges, collapsed = false, onNavigate, onToggleCollapse }) {
  const sections = useMemo(() => getNavigation(user), [user])
  const { tierLabel } = usePermissions()

  return (
    <>
      {/* Logo + collapse toggle (toggle is desktop-only) */}
      <div className={`h-16 flex items-center border-b border-gray-100 shrink-0 gap-1 ${collapsed ? 'justify-center px-2' : 'px-4'}`}>
        {collapsed && onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-gray-100 transition group"
          >
            <BrandLogo className="w-8 h-8 group-hover:hidden" />
            <IconChevronLeft className="w-4 h-4 text-gray-500 rotate-180 hidden group-hover:block" />
          </button>
        ) : (
          <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0" onClick={onNavigate}>
            <BrandLogo className="w-8 h-8" />
            <div className="leading-tight">
              <p className="text-gray-900 font-bold tracking-tight text-[15px]">NetFlow</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Workflow Automation</p>
            </div>
          </Link>
        )}
        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="ml-auto w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition shrink-0"
          >
            <IconChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav sections */}
      <nav className="flex-1 px-2.5 py-3 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.key} className="mb-4 last:mb-0">
            {!collapsed && (
              <p className="px-2.5 mb-1 text-[10px] font-bold text-gray-400 uppercase tracking-widest">{section.label}</p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.key}>
                  <NavLink
                    item={item}
                    collapsed={collapsed}
                    badgeCount={item.badge ? badges[item.badge] || 0 : 0}
                    onNavigate={onNavigate}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Role chip */}
      {!collapsed && user && (
        <div className="px-2.5 pb-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50/80 px-2.5 py-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
              {initials(user.name)}
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-semibold text-gray-800 truncate">{user.name}</p>
              <p className="text-[10px] text-gray-400">{tierLabel} workspace</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Sidebar({ user, badges }) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('fs.sidebarCollapsed') === '1' } catch { return false }
  })
  const toggleCollapsed = () => setCollapsed((c) => {
    const next = !c
    try { localStorage.setItem('fs.sidebarCollapsed', next ? '1' : '0') } catch { /* storage unavailable */ }
    return next
  })

  return (
    <aside className={`${collapsed ? 'w-[60px]' : 'w-[216px]'} shrink-0 hidden lg:flex bg-white border-r border-gray-200 text-gray-700 flex-col sticky top-0 h-screen transition-[width] duration-200`}>
      <SidebarContent user={user} badges={badges} collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
    </aside>
  )
}

function MobileSidebar({ user, badges, open, onClose }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className="absolute left-0 top-0 h-full w-72 bg-white shadow-pop flex flex-col animate-fade-in">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 z-10"
        >
          <IconClose className="w-4 h-4" />
        </button>
        <SidebarContent user={user} badges={badges} onNavigate={onClose} />
      </div>
    </div>
  )
}

// ---------- global search ------------------------------------------------

const TYPE_BADGE = {
  Request:  'bg-blue-50 text-blue-600',
  Form:     'bg-emerald-50 text-emerald-600',
  Workflow: 'bg-violet-50 text-violet-600',
  Page:     'bg-gray-100 text-gray-500',
}

function pageResults(user) {
  return getNavigation(user).flatMap((s) => s.items).map((it) => ({
    type: 'Page',
    id: it.to,
    label: it.label,
    sub: 'Go to page',
    to: it.to,
  }))
}

const cleanReqTitle = (s) => (s || '').replace(/\s*—\s*Approval Required\s*$/i, '')

function GlobalSearch({ user }) {
  const navigate = useNavigate()
  const tasks = useTasks()
  const forms = useForms()
  const workflows = useWorkflows()

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef(null)
  const boxRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const out = []

    for (const t of tasks) {
      const title = cleanReqTitle(t.title)
      if (title.toLowerCase().includes(q) || (t.department || '').toLowerCase().includes(q)) {
        out.push({ type: 'Request', id: t.id, label: title || 'Request', sub: t.status || t.department || 'Request', to: `/tasks/${t.id}` })
      }
    }
    for (const f of forms) {
      const name = f.name || f.title || ''
      if (name.toLowerCase().includes(q) || (f.category || '').toLowerCase().includes(q)) {
        out.push({ type: 'Form', id: f.id, label: name || 'Form', sub: f.category || 'Form', to: `/forms/${f.id}/fill` })
      }
    }
    if (canCreateWorkflow(user)) {
      for (const w of workflows) {
        const name = w.name || w.title || ''
        if (name.toLowerCase().includes(q) || (w.category || '').toLowerCase().includes(q)) {
          out.push({ type: 'Workflow', id: w.id, label: name || 'Workflow', sub: w.status || w.category || 'Workflow', to: '/workflows' })
        }
      }
    }
    for (const p of pageResults(user)) {
      if (p.label.toLowerCase().includes(q)) out.push(p)
    }

    const seen = new Set()
    return out.filter((r) => {
      const k = `${r.type}:${r.id}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    }).slice(0, 12)
  }, [query, tasks, forms, workflows, user])

  useEffect(() => { setActiveIdx(0) }, [query])

  const go = (r) => {
    if (!r) return
    setOpen(false)
    setQuery('')
    navigate(r.to)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown')      { e.preventDefault(); setOpen(true); setActiveIdx((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter')     { if (results.length) go(results[activeIdx]) }
    else if (e.key === 'Escape')    { setOpen(false); inputRef.current?.blur() }
  }

  const showDropdown = open && query.trim().length > 0

  return (
    <div ref={boxRef} className="flex-1 max-w-xl relative">
      <div className="relative">
        <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search or type a command…"
          className="w-full pl-9 pr-16 py-2.5 text-sm text-gray-700 border border-gray-200 rounded-xl bg-gray-50 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:bg-white transition"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5 bg-white font-sans pointer-events-none">
          Ctrl K
        </kbd>
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-pop overflow-hidden z-30 animate-scale-in">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-gray-400">No matches for &ldquo;{query.trim()}&rdquo;</div>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {results.map((r, i) => (
                <li key={`${r.type}:${r.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => go(r)}
                    className={`w-full text-left px-3 py-2 flex items-center gap-3 transition ${i === activeIdx ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}
                  >
                    <span className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded ${TYPE_BADGE[r.type] || TYPE_BADGE.Page}`}>{r.type}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium text-gray-800 truncate">{r.label}</span>
                      <span className="block text-[10px] text-gray-400 truncate">{r.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

// ---------- top bar ------------------------------------------------------

function TopBar({ user, unreadCount, onOpenMenu, onNewRequest }) {
  const navigate = useNavigate()
  const displayName = user?.name || 'Guest'
  const roleLabel = user?.role?.name
    ? (ROLE_LABELS[user.role.name] || user.role.name)
    : 'Member'
  // "New Request" is an employee affordance — managers/admins raise requests
  // from the Forms page and have their own Create Workflow entry points.
  const showNewRequest = isEmployee(user)

  return (
    <header className="h-16 bg-white/90 backdrop-blur border-b border-gray-200 px-4 sm:px-6 flex items-center gap-3 sm:gap-4 sticky top-0 z-20">
      {/* Mobile menu + logo */}
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition shrink-0"
      >
        <IconMenu className="w-5 h-5" />
      </button>
      <Link to="/dashboard" className="flex items-center gap-2 shrink-0 lg:hidden">
        <BrandLogo className="w-8 h-8" />
      </Link>

      <GlobalSearch user={user} />

      <div className="flex items-center gap-2 sm:gap-3 ml-auto">
        {showNewRequest && (
          <>
            <button
              type="button"
              onClick={onNewRequest}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 transition active:scale-[0.98]"
            >
              <IconPlus className="w-4 h-4" strokeWidth={2.4} />
              New Request
            </button>
            {/* Mobile: compact + button so phones can raise requests too */}
            <button
              type="button"
              onClick={onNewRequest}
              aria-label="New request"
              className="sm:hidden w-9 h-9 rounded-lg flex items-center justify-center bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/20 transition active:scale-95"
            >
              <IconPlus className="w-4 h-4" strokeWidth={2.4} />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => navigate('/notifications')}
          aria-label="Notifications"
          className="relative w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 transition"
        >
          <IconBell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <div className="w-px h-8 bg-gray-200" />

        <UserMenu user={user} displayName={displayName} roleLabel={roleLabel} />
      </div>
    </header>
  )
}

function UserMenu({ user, displayName, roleLabel }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const handleLogout = async () => {
    await authStore.logout()
    navigate('/login')
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-gray-100 transition"
      >
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xs font-semibold">
          {initials(displayName)}
        </div>
        <div className="text-left leading-tight hidden sm:block">
          <p className="text-sm font-medium text-gray-800 max-w-[10rem] truncate">{displayName}</p>
          <p className="text-[11px] text-gray-500">{roleLabel}</p>
        </div>
        <IconChevronDown className="w-3.5 h-3.5 text-gray-400 ml-0.5" />
      </button>
      {open && user && (
        <div
          className="absolute right-0 mt-2 w-52 bg-white border border-gray-200 rounded-xl shadow-pop z-30 py-1.5 animate-scale-in"
          onMouseLeave={() => setOpen(false)}
        >
          <div className="px-3.5 py-2 border-b border-gray-100 mb-1">
            <p className="text-xs font-semibold text-gray-800 truncate">{displayName}</p>
            <p className="text-[11px] text-gray-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={() => { setOpen(false); navigate('/profile') }}
            className="w-full text-left px-3.5 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
          >
            <IconUser className="w-4 h-4 text-gray-400" />
            Your profile
          </button>
          <div className="my-1 h-px bg-gray-100" />
          <button
            onClick={handleLogout}
            className="w-full text-left px-3.5 py-2 text-sm text-gray-700 hover:bg-red-50 hover:text-red-600 flex items-center gap-2.5"
          >
            <IconLogout className="w-4 h-4 text-gray-400" />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- AppShell -----------------------------------------------------

export default function AppShell({
  title,
  subtitle,
  actions,
  back,
  children,
  mainClass = 'flex-1 p-4 sm:p-6 overflow-y-auto'
}) {
  const user = useUser()
  const tasks = useTasks()
  const unreadCount = useUnreadCount()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [newRequestOpen, setNewRequestOpen] = useState(false)

  const pendingCount = useMemo(
    () => tasks.filter(
      (t) => t.status === 'Pending' && user && String(t.assignedToId) === String(user._id)
    ).length,
    [tasks, user]
  )

  const badges = useMemo(
    () => ({ pendingTasks: pendingCount, unread: unreadCount }),
    [pendingCount, unreadCount]
  )

  const hasTitleRow = title || subtitle || actions || back

  return (
    <div className="min-h-screen flex bg-gray-50/80 text-gray-800">
      <Sidebar user={user} badges={badges} />
      <MobileSidebar user={user} badges={badges} open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          user={user}
          unreadCount={unreadCount}
          onOpenMenu={() => setMobileOpen(true)}
          onNewRequest={() => setNewRequestOpen(true)}
        />

        <main className={mainClass}>
          {hasTitleRow && (
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 mb-5 animate-slide-up">
              <div className="min-w-0">
                {back && (
                  <Link
                    to={back.to}
                    className="text-xs text-gray-500 hover:text-indigo-600 inline-flex items-center gap-1 mb-1 transition"
                  >
                    <IconChevronLeft className="w-3 h-3" strokeWidth={2.5} />
                    {back.label}
                  </Link>
                )}
                {title && (
                  <h1 className="text-2xl font-bold text-gray-900 leading-tight tracking-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <div className="text-sm text-gray-500 mt-1">{subtitle}</div>
                )}
              </div>
              {actions && (
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {actions}
                </div>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* New Request picker — rendered at the shell root (not inside the
          header, whose backdrop-filter would trap the fixed overlay). */}
      <NewRequestModal open={newRequestOpen} onClose={() => setNewRequestOpen(false)} />

      {/* Floating AI assistant — hidden automatically when no LLM is configured */}
      <AssistantWidget />

      {/* Global toast notifications */}
      <Toaster />
    </div>
  )
}
