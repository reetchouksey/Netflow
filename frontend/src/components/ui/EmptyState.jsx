import React from 'react'
import { IconInbox } from '../icons'

export default function EmptyState({ icon: Icon = IconInbox, title, message, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center px-6 py-14 animate-fade-in ${className}`}>
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100/70 flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-indigo-400" />
      </div>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {message && <p className="text-xs text-gray-500 mt-1 max-w-sm leading-relaxed">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
