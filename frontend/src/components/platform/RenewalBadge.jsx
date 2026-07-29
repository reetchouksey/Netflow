// components/platform/RenewalBadge.jsx
// How long a tenant's subscription has left. The pill only speaks up once the
// term is inside the warning window or has already lapsed, so tenants with
// months to run don't add noise to the table.

import { AlertTriangle, CalendarClock } from 'lucide-react'

export default function RenewalBadge({ renewal, className = '' }) {
  if (!renewal || !(renewal.expiring || renewal.expired)) return null

  const Icon = renewal.urgent ? AlertTriangle : CalendarClock

  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${renewal.badge} ${className}`}
      title={`Subscription ends ${renewal.dateLabel}`}
    >
      <Icon className="w-3 h-3 shrink-0" strokeWidth={2.4} />
      {renewal.label}
    </span>
  )
}

// Table cell shape: the end date, then either the countdown pill or a quiet
// note of the days remaining.
export function RenewalCell({ renewal }) {
  if (!renewal) {
    return <span className="text-[12px] text-gray-400 dark:text-slate-500">No end date</span>
  }

  const flagged = renewal.expiring || renewal.expired

  return (
    <div className="min-w-[104px]">
      <p
        className={`text-[12px] font-semibold whitespace-nowrap ${
          flagged ? renewal.text : 'text-gray-700 dark:text-slate-300'
        }`}
      >
        {renewal.dateLabel}
      </p>
      {flagged ? (
        <RenewalBadge renewal={renewal} className="mt-1" />
      ) : (
        <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">{renewal.daysLeft} days left</p>
      )}
    </div>
  )
}
