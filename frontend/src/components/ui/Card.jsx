import React from 'react'

export default function Card({ className = '', hover = false, children, ...props }) {
  return (
    <div
      className={`bg-white dark:bg-[#111a2e] border border-gray-200/70 dark:border-white/10 rounded-[20px] shadow-soft ${hover ? 'transition-all duration-200 hover:shadow-card-hover hover:border-gray-300/70 dark:hover:border-white/20 hover:-translate-y-0.5' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, actions, className = '' }) {
  return (
    <div className={`flex items-start justify-between gap-3 px-5 pt-5 pb-4 ${className}`}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100 leading-snug">{title}</h3>
        {subtitle && <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, delta, deltaTone = 'neutral', icon: Icon, iconClass = 'bg-indigo-50 text-indigo-600', className = '' }) {
  const tones = {
    positive: 'text-emerald-600 bg-emerald-50',
    negative: 'text-red-600 bg-red-50',
    neutral: 'text-gray-500 bg-gray-100',
  }
  return (
    <Card hover className={`p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-slate-100 mt-1.5 tracking-tight">{value}</p>
          {delta != null && (
            <span className={`inline-flex items-center gap-1 mt-2 px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${tones[deltaTone]}`}>
              {delta}
            </span>
          )}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Card>
  )
}
