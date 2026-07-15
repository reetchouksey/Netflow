import React from 'react'
import { IconSearch } from '../icons'

const fieldBase =
  'w-full text-sm text-gray-800 dark:text-slate-100 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl placeholder-gray-400 dark:placeholder-slate-500 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-brand-500/15 focus:border-brand-500 dark:focus:border-brand-400 disabled:bg-gray-50 dark:disabled:bg-white/5 disabled:text-gray-400 dark:disabled:text-slate-500'

export function Field({ label, hint, error, required, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="block text-xs text-red-600 dark:text-red-400 mt-1">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-gray-400 dark:text-slate-500 mt-1">{hint}</span>
      ) : null}
    </label>
  )
}

export function Input({ className = '', invalid = false, ...props }) {
  return (
    <input
      className={`${fieldBase} px-4 py-3 ${invalid ? 'border-red-300 focus:ring-red-500/15 focus:border-red-400' : ''} ${className}`}
      {...props}
    />
  )
}

export function Textarea({ className = '', rows = 3, ...props }) {
  return <textarea rows={rows} className={`${fieldBase} px-4 py-3 resize-y ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={`${fieldBase} pl-4 pr-9 py-3 appearance-none bg-no-repeat bg-[right_0.75rem_center] bg-[length:1rem] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 fill=%22none%22 viewBox=%220 0 24 24%22 stroke=%22%239ca3af%22 stroke-width=%222%22><path stroke-linecap=%22round%22 stroke-linejoin=%22round%22 d=%22M19 9l-7 7-7-7%22/></svg>')] ${className}`} {...props}>
      {children}
    </select>
  )
}

export function SearchInput({ className = '', ...props }) {
  return (
    <div className={`relative ${className}`}>
      <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
      <input type="search" className={`${fieldBase} pl-10 pr-4 py-3`} {...props} />
    </div>
  )
}
