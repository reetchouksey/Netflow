import React from 'react'
import { Link } from 'react-router-dom'
import { IconChevronLeft } from '../icons'

export default function PageHeader({ title, subtitle, back, actions, badge, className = '' }) {
  return (
    <div className={`flex flex-col md:flex-row md:items-start md:justify-between gap-3 mb-6 animate-slide-up ${className}`}>
      <div className="min-w-0">
        {back && (
          <Link
            to={back.to}
            className="text-xs font-medium text-gray-500 hover:text-indigo-600 inline-flex items-center gap-1 mb-1.5 transition"
          >
            <IconChevronLeft className="w-3 h-3" strokeWidth={2.5} />
            {back.label}
          </Link>
        )}
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight leading-tight">{title}</h1>
          {badge}
        </div>
        {subtitle && <div className="text-sm text-gray-500 mt-1">{subtitle}</div>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  )
}
