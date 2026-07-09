import React from 'react'

const TONES = {
  gray: 'bg-gray-100 text-gray-600 ring-gray-500/10',
  brand: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  red: 'bg-red-50 text-red-700 ring-red-600/10',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/10',
}

// Common status words → tone, so pages don't each maintain their own map.
export const STATUS_TONES = {
  pending: 'amber',
  'in review': 'blue',
  approved: 'green',
  completed: 'green',
  active: 'green',
  published: 'green',
  rejected: 'red',
  escalated: 'red',
  failed: 'red',
  cancelled: 'gray',
  draft: 'gray',
  paused: 'amber',
  archived: 'gray',
}

export default function Badge({ tone = 'gray', dot = false, className = '', children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${TONES[tone] || TONES.gray} ${className}`}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  )
}

export function StatusBadge({ status, className = '' }) {
  const tone = STATUS_TONES[String(status || '').toLowerCase()] || 'gray'
  return <Badge tone={tone} dot className={className}>{status}</Badge>
}
