import React from 'react'

const VARIANTS = {
  primary:
    'bg-gradient-to-br from-brand-500 to-brand-400 hover:from-brand-600 hover:to-brand-500 text-white shadow-[0_10px_24px_-8px_rgba(109,93,246,0.55)] hover:shadow-[0_14px_30px_-8px_rgba(109,93,246,0.65)] hover:-translate-y-0.5 border border-transparent',
  secondary:
    'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 hover:border-gray-300 hover:-translate-y-0.5 shadow-card dark:bg-white/5 dark:text-slate-200 dark:border-white/10 dark:hover:bg-white/10 dark:hover:border-white/20',
  outline:
    'bg-transparent text-brand-600 border border-brand-300 hover:bg-brand-50 hover:-translate-y-0.5 dark:text-brand-300 dark:border-brand-500/40 dark:hover:bg-brand-500/10',
  ghost:
    'bg-transparent text-gray-600 border border-transparent hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
  danger:
    'bg-gradient-to-br from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600 text-white border border-transparent shadow-[0_10px_24px_-8px_rgba(244,63,94,0.55)] hover:-translate-y-0.5',
  dangerGhost:
    'bg-transparent text-red-600 border border-transparent hover:bg-red-50',
  success:
    'bg-gradient-to-br from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border border-transparent shadow-[0_10px_24px_-8px_rgba(16,185,129,0.5)] hover:-translate-y-0.5',
}

const SIZES = {
  xs: 'px-2.5 py-1.5 text-xs rounded-lg gap-1.5',
  sm: 'px-3 py-2 text-xs rounded-[12px] gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-[14px] gap-2',
  lg: 'px-5 py-3 text-sm rounded-[14px] gap-2',
}

export function Spinner({ className = 'w-4 h-4' }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}

export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0 active:scale-[0.98] ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading ? <Spinner className="w-4 h-4" /> : Icon ? <Icon className="w-4 h-4 shrink-0" /> : null}
      {children}
    </button>
  )
}
