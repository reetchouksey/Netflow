// components/QuotaNotice.jsx
// Shows how much of a subscription allowance is left, so hitting the cap is never
// a surprise. Renders nothing when the plan grants the resource without a limit.

import { Card } from './ui'

const TONES = {
  ok: { bar: 'bg-emerald-500', text: 'text-gray-500 dark:text-slate-400' },
  near: { bar: 'bg-amber-500', text: 'text-amber-600' },
  full: { bar: 'bg-rose-500', text: 'text-rose-600' },
}

export default function QuotaNotice({ quota, className = 'mb-4' }) {
  if (quota.unlimited) return null

  const tone = quota.atLimit ? TONES.full : quota.nearLimit ? TONES.near : TONES.ok

  return (
    <Card className={`p-3.5 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-brand-50 text-brand-600 border border-brand-100 shrink-0">
          {quota.planName} plan
        </span>
        <p className="text-[12px] font-semibold text-gray-700 dark:text-slate-200">
          {quota.used} of {quota.limit} {quota.label.many} used
        </p>
        <p className={`text-[12px] font-medium ${tone.text}`}>
          {quota.atLimit
            ? 'Limit reached — upgrade the plan to add more'
            : `${quota.remaining} ${quota.remaining === 1 ? quota.label.one : quota.label.many} left`}
        </p>
        <div className="w-full sm:flex-1 sm:min-w-[140px] h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
            style={{ width: `${Math.max(quota.percent, 2)}%` }}
          />
        </div>
      </div>
    </Card>
  )
}
