// components/icons.jsx
// Shared stroke-icon set used by navigation, page headers and UI components.

import React from 'react'

const base = (props) => ({
  xmlns: 'http://www.w3.org/2000/svg',
  fill: 'none',
  viewBox: '0 0 24 24',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  ...props,
})

export const IconDashboard = (p) => (
  <svg {...base(p)}><path d="M3 12l2-2 4 4 8-8 4 4" /><rect x="3" y="14" width="18" height="6" rx="1" /></svg>
)
export const IconForms = (p) => (
  <svg {...base(p)}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 12h6M9 16h4" /></svg>
)
export const IconWorkflows = (p) => (
  <svg {...base(p)}><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="12" cy="18" r="2.5" /><path d="M8 7.5l3 8M16 7.5l-3 8" /></svg>
)
export const IconTasks = (p) => (
  <svg {...base(p)}><path d="M9 12l2 2 4-4M5 7a2 2 0 012-2h10a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V7z" /></svg>
)
export const IconAnalytics = (p) => (
  <svg {...base(p)}><path d="M4 19V5M4 19h16M9 15V9M14 15v-3M19 15V7" /></svg>
)
export const IconAudit = (p) => (
  <svg {...base(p)}><path d="M9 12h6M9 16h6M9 8h6M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z" /></svg>
)
export const IconBell = (p) => (
  <svg {...base(p)}><path d="M15 17h5l-1.4-1.4A2 2 0 0118 14.17V11a6 6 0 10-12 0v3.17a2 2 0 01-.6 1.43L4 17h5m6 0a3 3 0 11-6 0" /></svg>
)
export const IconSettings = (p) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" /></svg>
)
export const IconUsers = (p) => (
  <svg {...base(p)}><path d="M17 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></svg>
)
export const IconShield = (p) => (
  <svg {...base(p)}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
)
export const IconRouting = (p) => (
  <svg {...base(p)}><path d="M6 3v12a3 3 0 003 3h9" /><path d="M15 15l3 3-3 3" /><circle cx="6" cy="3" r="0" /><path d="M6 3h9a3 3 0 013 3v3" /><path d="M15 12l3-3-3-3" /></svg>
)
export const IconSearch = (p) => (
  <svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></svg>
)
export const IconPlus = (p) => (
  <svg {...base(p)}><path d="M12 4v16m8-8H4" /></svg>
)
export const IconChevronLeft = (p) => (
  <svg {...base(p)}><path d="M15 19l-7-7 7-7" /></svg>
)
export const IconChevronDown = (p) => (
  <svg {...base(p)}><path d="M19 9l-7 7-7-7" /></svg>
)
export const IconChevronRight = (p) => (
  <svg {...base(p)}><path d="M9 5l7 7-7 7" /></svg>
)
export const IconClose = (p) => (
  <svg {...base(p)}><path d="M6 18L18 6M6 6l12 12" /></svg>
)
export const IconCheck = (p) => (
  <svg {...base(p)}><path d="M5 13l4 4L19 7" /></svg>
)
export const IconInbox = (p) => (
  <svg {...base(p)}><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z" /></svg>
)
export const IconDownload = (p) => (
  <svg {...base(p)}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><path d="M7 10l5 5 5-5M12 15V3" /></svg>
)
export const IconFilter = (p) => (
  <svg {...base(p)}><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" /></svg>
)
export const IconTrash = (p) => (
  <svg {...base(p)}><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" /></svg>
)
export const IconEdit = (p) => (
  <svg {...base(p)}><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
)
export const IconEye = (p) => (
  <svg {...base(p)}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
)
export const IconClock = (p) => (
  <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>
)
export const IconAlert = (p) => (
  <svg {...base(p)}><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><path d="M12 9v4M12 17h.01" /></svg>
)
export const IconSparkles = (p) => (
  <svg {...base(p)}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" /></svg>
)
export const IconMail = (p) => (
  <svg {...base(p)}><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" /></svg>
)
export const IconBriefcase = (p) => (
  <svg {...base(p)}><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16" /></svg>
)
export const IconLogout = (p) => (
  <svg {...base(p)}><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></svg>
)
export const IconUser = (p) => (
  <svg {...base(p)}><circle cx="12" cy="8" r="3" /><path d="M4 20c0-3 4-5 8-5s8 2 8 5" /></svg>
)
export const IconMenu = (p) => (
  <svg {...base(p)}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
)
export const IconExternal = (p) => (
  <svg {...base(p)}><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><path d="M15 3h6v6M10 14L21 3" /></svg>
)
