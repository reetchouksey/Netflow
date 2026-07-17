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
import { IconChevronLeft, IconChevronRight, IconChevronDown, IconPlus, IconLogout, IconUser, IconMenu, IconClose } from './icons'
import {
  Sun, Moon, MessageSquare,
  LayoutDashboard, ListChecks, FileText, Bell as BellIcon, Workflow as WorkflowIcon,
  BarChart3, GitBranch, Users as UsersIcon, ScrollText, Settings,
  Sparkles, ShieldCheck, Building2, LifeBuoy,
} from 'lucide-react'
import { Toaster } from './ui'
import NewRequestModal from './NewRequestModal'
import AssistantWidget from './AssistantWidget'
import NotificationsBell from './NotificationsBell'
import NotificationAlerts from './NotificationAlerts'
import { useTheme } from '../lib/themeStore'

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

// Brand mark for the (dark) sidebar: a gradient rounded square with the "N".
function SidebarLogo({ className = 'w-9 h-9' }) {
  return (
    <span className={`${className} rounded-2xl flex items-center justify-center shrink-0 bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-600 shadow-[0_10px_24px_-6px_rgba(99,102,241,0.75)]`}>
      <svg viewBox="0 0 24 24" className="w-1/2 h-1/2 text-white" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 19V5l12 14V5" />
      </svg>
    </span>
  )
}

// Modern Lucide icons keyed by nav item — swapped in for the sidebar only, so
// routes/navigation config stay untouched. Unknown keys fall back to the
// item's configured icon.
const NAV_ICONS = {
  dashboard: LayoutDashboard,
  tasks: ListChecks,
  forms: FileText,
  alerts: BellIcon,
  workflows: WorkflowIcon,
  analytics: BarChart3,
  routing: GitBranch,
  users: UsersIcon,
  roles: ShieldCheck,
  teams: Building2,
  audit: ScrollText,
  profile: Settings,
  help: LifeBuoy,
}

function NavLink({ item, collapsed, badgeCount, onNavigate }) {
  const { pathname } = useLocation()
  const Icon = NAV_ICONS[item.key] || item.icon
  const isActive = pathname === item.to || pathname.startsWith(item.to + '/')
  const showBadge = badgeCount > 0

  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={isActive ? 'page' : undefined}
      className={`group relative flex items-center gap-3 rounded-[14px] px-3 min-h-[48px] text-[13px] transition-all duration-200 ease-in-out ${collapsed ? 'justify-center' : ''} ${
        isActive
          ? 'font-semibold text-white bg-brand-500 shadow-[0_8px_18px_-8px_rgba(109,93,246,0.7)]'
          : 'font-medium text-gray-600 dark:text-slate-300 hover:bg-brand-500 hover:text-white hover:font-semibold'
      }`}
    >
      {isActive && !collapsed && (
        <span className="absolute -left-3 top-1/2 -translate-y-1/2 h-5 w-1 rounded-full bg-white" />
      )}
      <Icon
        className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-105 ${isActive ? 'text-white' : 'text-gray-400 dark:text-slate-400 group-hover:text-white'}`}
        strokeWidth={2}
      />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!collapsed && showBadge && (
        <span className={`relative text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center ${isActive ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'}`}>
          <span className={`absolute inset-0 rounded-full ${isActive ? '' : 'bg-rose-500 animate-ping opacity-60'}`} />
          <span className="relative">{badgeCount > 99 ? '99+' : badgeCount}</span>
        </span>
      )}
      {collapsed && showBadge && (
        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#0F172A]">
          <span className="absolute inset-0 rounded-full bg-rose-500 animate-ping opacity-70" />
        </span>
      )}
    </Link>
  )
}

// A top-level collapsible nav group. "Dashboard" is a navigable parent (its
// label navigates + expands, the chevron only toggles) whose children render
// with a tree connector; the other groups are category headers that toggle.
function NavGroup({ group, collapsed, badges, onNavigate }) {
  const { pathname } = useLocation()
  const routes = [group.to, ...group.items.map((i) => i.to)].filter(Boolean)
  const containsActive = routes.some((to) => pathname === to || pathname.startsWith(to + '/'))
  const [open, setOpen] = useState(containsActive)

  const badgeFor = (it) => (it.badge ? badges[it.badge] || 0 : 0)

  // Collapsed rail: flatten to icon-only links (parent, then children).
  if (collapsed) {
    return (
      <div className="mb-4 last:mb-0 space-y-1.5">
        {group.to && (
          <NavLink item={{ key: group.key, label: group.label, to: group.to, icon: group.icon }} collapsed badgeCount={0} onNavigate={onNavigate} />
        )}
        {group.items.map((it) => (
          <NavLink key={it.key} item={it} collapsed badgeCount={badgeFor(it)} onNavigate={onNavigate} />
        ))}
      </div>
    )
  }

  const parentActive = group.to ? pathname === group.to : false
  const ParentIcon = NAV_ICONS[group.key] || group.icon

  return (
    <div className="mb-4 last:mb-0">
      {group.to ? (
        // Navigable parent (Dashboard): link + separate chevron toggle.
        <div
          className={`group relative flex items-center rounded-[14px] pr-1 transition-all duration-200 ease-in-out ${
            parentActive ? 'bg-brand-500 shadow-[0_8px_18px_-8px_rgba(109,93,246,0.7)]' : 'hover:bg-brand-500'
          }`}
        >
          <Link
            to={group.to}
            onClick={() => { setOpen(true); onNavigate?.() }}
            aria-current={parentActive ? 'page' : undefined}
            className={`flex-1 min-w-0 flex items-center gap-3 pl-3 min-h-[48px] text-[13px] rounded-l-[14px] ${
              parentActive ? 'font-semibold text-white' : 'font-medium text-gray-600 dark:text-slate-300 group-hover:text-white group-hover:font-semibold'
            }`}
          >
            <ParentIcon className={`w-5 h-5 shrink-0 ${parentActive ? 'text-white' : 'text-gray-400 dark:text-slate-400 group-hover:text-white'}`} strokeWidth={2} />
            <span className="flex-1 truncate">{group.label}</span>
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={`${open ? 'Collapse' : 'Expand'} ${group.label}`}
            aria-expanded={open}
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
              parentActive ? 'text-white hover:bg-white/15' : 'text-gray-400 dark:text-slate-400 group-hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <IconChevronDown className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      ) : (
        // Category header: label + chevron, toggles only.
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
        >
          <span className="text-[10px] font-extrabold text-gray-500 dark:text-white/95 uppercase tracking-[0.14em]">{group.label}</span>
          <IconChevronDown className={`w-3.5 h-3.5 text-gray-400 dark:text-white/80 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      )}

      <div className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          {group.tree ? (
            <ul className="mt-1 ml-[26px] pl-3 border-l border-gray-200 dark:border-white/10 space-y-1">
              {group.items.map((it) => (
                <li key={it.key} className="relative">
                  <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-3 h-px bg-gray-200 dark:bg-white/10" />
                  <NavLink item={it} collapsed={false} badgeCount={badgeFor(it)} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {group.items.map((it) => (
                <li key={it.key}>
                  <NavLink item={it} collapsed={false} badgeCount={badgeFor(it)} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function SidebarContent({ user, badges, collapsed = false, onNavigate, onToggleCollapse }) {
  const groups = useMemo(() => getNavigation(user), [user])

  return (
    <>
      {/* Sticky brand area */}
      <div className={`h-20 flex items-center shrink-0 gap-2.5 border-b border-gray-200 dark:border-white/10 sticky top-0 z-10 ${collapsed ? 'justify-center px-2' : 'px-4'}`}>
        {collapsed && onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-9 h-9 rounded-2xl flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/10 transition group"
          >
            <span className="group-hover:hidden"><SidebarLogo className="w-9 h-9" /></span>
            <IconChevronLeft className="w-4 h-4 text-gray-500 dark:text-slate-300 rotate-180 hidden group-hover:block" />
          </button>
        ) : (
          <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0" onClick={onNavigate}>
            <SidebarLogo className="w-9 h-9" />
            <div className="leading-tight min-w-0">
              <p className="text-gray-900 dark:text-white font-bold tracking-tight text-[15px]">NetFlow</p>
              <p className="text-[10px] text-gray-400 dark:text-slate-400 mt-0.5 truncate">Workflow Automation</p>
            </div>
          </Link>
        )}
        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="ml-auto w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 dark:text-slate-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition shrink-0"
          >
            <IconChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Collapsible nav groups — scrollable with a subtle styled scrollbar. */}
      <nav className="flex-1 px-3 py-4 mt-1 overflow-y-auto sidebar-scroll">
        {groups.map((group) => (
          <NavGroup key={group.key} group={group} collapsed={collapsed} badges={badges} onNavigate={onNavigate} />
        ))}
      </nav>

      {/* Need-help card — pinned above the bottom edge (expanded only). */}
      {!collapsed && (
        <div className="px-3 pb-4 shrink-0">
          <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-3.5">
            <p className="text-[13px] font-semibold text-gray-800 dark:text-slate-100">Need help?</p>
            <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">Check our documentation or contact support.</p>
            <Link
              to="/help"
              onClick={onNavigate}
              className="mt-2.5 inline-flex items-center gap-1.5 w-full justify-center rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-[12px] font-semibold px-3 py-2 transition-colors"
            >
              View documentation
            </Link>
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
    <aside className={`${collapsed ? 'w-[76px]' : 'w-[260px]'} shrink-0 hidden lg:flex bg-white dark:bg-[#0F172A] border-r border-gray-200 dark:border-white/10 text-gray-700 dark:text-slate-200 flex-col sticky top-0 h-screen transition-[width] duration-300 ease-out`}>
      <SidebarContent user={user} badges={badges} collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
    </aside>
  )
}

function MobileSidebar({ user, badges, open, onClose }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-gray-900/50 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className="absolute left-0 top-0 h-full w-[260px] bg-white dark:bg-[#0F172A] shadow-pop flex flex-col animate-fade-in text-gray-700 dark:text-slate-200">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-gray-700 dark:hover:text-white z-20"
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

// Flatten nav to a list of navigable entries (navigable group parents + items).
function navEntries(user) {
  return getNavigation(user).flatMap((g) => [
    ...(g.to ? [{ key: g.key, label: g.label, to: g.to }] : []),
    ...g.items,
  ])
}

function pageResults(user) {
  return navEntries(user).map((it) => ({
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
        <Sparkles className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-indigo-500 dark:text-indigo-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search or ask AI…"
          className="w-full h-[52px] pl-11 pr-16 text-sm text-gray-700 dark:text-slate-200 border border-gray-200/70 dark:border-white/10 rounded-[18px] bg-white/60 dark:bg-white/5 backdrop-blur placeholder-gray-400 dark:placeholder-slate-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 focus:border-brand-400 focus:bg-white dark:focus:bg-white/10 transition-all duration-200 shadow-sm"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 dark:text-slate-400 border border-gray-200 dark:border-white/10 rounded px-1.5 py-0.5 bg-white dark:bg-white/5 font-sans pointer-events-none">
          Ctrl K
        </kbd>
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-[#1e293b] border border-gray-200 dark:border-white/10 rounded-xl shadow-pop overflow-hidden z-30 animate-scale-in">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-gray-400 dark:text-slate-400">No matches for &ldquo;{query.trim()}&rdquo;</div>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {results.map((r, i) => (
                <li key={`${r.type}:${r.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => go(r)}
                    className={`w-full text-left px-3 py-2 flex items-center gap-3 transition ${i === activeIdx ? 'bg-indigo-50 dark:bg-white/10' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`}
                  >
                    <span className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded ${TYPE_BADGE[r.type] || TYPE_BADGE.Page}`}>{r.type}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium text-gray-800 dark:text-slate-100 truncate">{r.label}</span>
                      <span className="block text-[10px] text-gray-400 dark:text-slate-400 truncate">{r.sub}</span>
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

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
      className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-white/10 transition"
    >
      {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
    </button>
  )
}

function TopBar({ user, onOpenMenu, onNewRequest }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const displayName = user?.name || 'Guest'
  const roleLabel = user?.role?.name
    ? (ROLE_LABELS[user.role.name] || user.role.name)
    : 'Member'
  // "New Request" is an employee affordance — managers/admins raise requests
  // from the Forms page and have their own Create Workflow entry points.
  const showNewRequest = isEmployee(user)
  // Breadcrumb: current page label derived from the nav config.
  const crumb =
    navEntries(user).find(
      (it) => pathname === it.to || pathname.startsWith(it.to + '/')
    )?.label || 'Dashboard'

  return (
    <header className="h-[72px] bg-white/70 dark:bg-[#0f172a]/70 backdrop-blur-xl border-b border-gray-200/60 dark:border-white/10 px-4 sm:px-6 flex items-center gap-3 sm:gap-4 sticky top-0 z-20">
      {/* Mobile menu + logo */}
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 transition shrink-0"
      >
        <IconMenu className="w-5 h-5" />
      </button>
      <Link to="/dashboard" className="flex items-center gap-2 shrink-0 lg:hidden">
        <BrandLogo className="w-8 h-8" />
      </Link>

      {/* Breadcrumb (desktop) */}
      <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-1.5 text-sm shrink-0">
        <Link to="/dashboard" className="text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 transition">Home</Link>
        <IconChevronRight className="w-3.5 h-3.5 text-gray-300 dark:text-slate-600" />
        <span className="font-semibold text-gray-800 dark:text-slate-100">{crumb}</span>
      </nav>

      <GlobalSearch user={user} />

      <div className="flex items-center gap-2 sm:gap-3 ml-auto">
        {showNewRequest && (
          <>
            <button
              type="button"
              onClick={onNewRequest}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-gradient-to-br from-brand-500 to-brand-400 hover:from-brand-600 hover:to-brand-500 text-white text-sm font-semibold shadow-[0_10px_24px_-8px_rgba(109,93,246,0.55)] hover:-translate-y-0.5 transition-all duration-200 active:scale-[0.98]"
            >
              <IconPlus className="w-4 h-4" strokeWidth={2.4} />
              New Request
            </button>
            {/* Mobile: compact + button so phones can raise requests too */}
            <button
              type="button"
              onClick={onNewRequest}
              aria-label="New request"
              className="sm:hidden w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-brand-500 to-brand-400 text-white shadow-[0_8px_20px_-8px_rgba(109,93,246,0.55)] transition active:scale-95"
            >
              <IconPlus className="w-4 h-4" strokeWidth={2.4} />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => navigate('/notifications')}
          aria-label="Messages"
          title="Messages"
          className="hidden sm:flex relative w-9 h-9 rounded-lg items-center justify-center text-gray-500 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 transition"
        >
          <MessageSquare className="w-[18px] h-[18px]" />
        </button>

        <ThemeToggle />

        <NotificationsBell />

        <div className="w-px h-8 bg-gray-200 dark:bg-white/10" />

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
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 transition"
      >
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xs font-semibold">
          {initials(displayName)}
        </div>
        <div className="text-left leading-tight hidden sm:block">
          <p className="text-sm font-medium text-gray-800 dark:text-slate-100 max-w-[10rem] truncate">{displayName}</p>
          <p className="text-[11px] text-gray-500 dark:text-slate-400">{roleLabel}</p>
        </div>
        <IconChevronDown className="w-3.5 h-3.5 text-gray-400 dark:text-slate-500 ml-0.5" />
      </button>
      {open && user && (
        <div
          className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#1e293b] border border-gray-200 dark:border-white/10 rounded-xl shadow-pop z-30 py-1.5 animate-scale-in"
          onMouseLeave={() => setOpen(false)}
        >
          <div className="px-3.5 py-2 border-b border-gray-100 dark:border-white/10 mb-1">
            <p className="text-xs font-semibold text-gray-800 dark:text-slate-100 truncate">{displayName}</p>
            <p className="text-[11px] text-gray-400 dark:text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={() => { setOpen(false); navigate('/profile') }}
            className="w-full text-left px-3.5 py-2 text-sm text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2.5"
          >
            <IconUser className="w-4 h-4 text-gray-400 dark:text-slate-400" />
            Your profile
          </button>
          <div className="my-1 h-px bg-gray-100 dark:bg-white/10" />
          <button
            onClick={handleLogout}
            className="w-full text-left px-3.5 py-2 text-sm text-gray-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-2.5"
          >
            <IconLogout className="w-4 h-4 text-gray-400 dark:text-slate-400" />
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
  mainClass = 'flex-1 p-4 sm:p-8 overflow-y-auto'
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
    <div className="min-h-screen flex bg-[#F5F7FB] dark:bg-[#0b1120] text-gray-800 dark:text-slate-200">
      <Sidebar user={user} badges={badges} />
      <MobileSidebar user={user} badges={badges} open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          user={user}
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
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100 leading-tight tracking-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <div className="text-sm text-gray-500 dark:text-slate-400 mt-1">{subtitle}</div>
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

      {/* Real-time notification toasts (bridges the store's new-notification
          events to the toast stack) */}
      <NotificationAlerts />

      {/* Global toast notifications */}
      <Toaster />
    </div>
  )
}
