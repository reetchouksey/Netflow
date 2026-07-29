// pages/platform/Billing.jsx
// Platform-wide billing: recurring revenue summary plus the tenant invoice
// ledger, including the failed/overdue rows that drive "Needs attention".

import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import { Card, Button } from '../../components/ui'
import { Download, DollarSign, AlertCircle, Clock, CheckCircle2 } from 'lucide-react'
import { INVOICES, INVOICE_TONE, money } from '../../lib/platformData'
import { usePlatformOrgs } from '../../lib/platformStore'

const FILTERS = ['All invoices', 'Paid', 'Open', 'Failed', 'Overdue']

function SummaryCard({ icon: Icon, iconClass, label, value, sub }) {
  return (
    <Card hover className="p-4">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${iconClass}`}>
        <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
      </div>
      <p className="text-[11px] font-medium text-gray-500 dark:text-slate-400">{label}</p>
      <p className="text-[22px] font-bold text-gray-900 dark:text-slate-100 mt-1 tracking-tight leading-none">{value}</p>
      {sub && <p className="text-[10px] text-gray-400 dark:text-slate-500 mt-2">{sub}</p>}
    </Card>
  )
}

export default function Billing() {
  const [filter, setFilter] = useState(FILTERS[0])

  const orgs = usePlatformOrgs()
  const mrr = useMemo(() => orgs.reduce((acc, o) => acc + o.mrr, 0), [orgs])

  const totals = useMemo(() => {
    const by = (status) => INVOICES.filter((i) => i.status === status)
    return {
      collected: by('Paid').reduce((a, i) => a + i.amount, 0),
      outstanding: INVOICES.filter((i) => i.status !== 'Paid').reduce((a, i) => a + i.amount, 0),
      failed: by('Failed').length + by('Overdue').length,
    }
  }, [])

  const rows = useMemo(
    () => (filter === FILTERS[0] ? INVOICES : INVOICES.filter((i) => i.status === filter)),
    [filter]
  )

  return (
    <AppShell
      title="Billing"
      subtitle="Recurring revenue and tenant invoices across NetFlow"
      actions={<Button icon={Download} variant="secondary">Export ledger</Button>}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        <SummaryCard
          icon={DollarSign} iconClass="bg-emerald-50 text-emerald-600"
          label="Monthly Recurring" value={money(mrr, { compact: true })} sub="Across all active plans"
        />
        <SummaryCard
          icon={CheckCircle2} iconClass="bg-indigo-50 text-indigo-600"
          label="Collected" value={money(totals.collected, { compact: true })} sub="This billing cycle"
        />
        <SummaryCard
          icon={Clock} iconClass="bg-amber-50 text-amber-600"
          label="Outstanding" value={money(totals.outstanding, { compact: true })} sub="Open, failed and overdue"
        />
        <SummaryCard
          icon={AlertCircle} iconClass="bg-rose-50 text-rose-600"
          label="Needs Action" value={totals.failed} sub="Failed or overdue invoices"
        />
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="p-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-[12px] text-[12px] font-semibold transition ${
                filter === f
                  ? 'bg-brand-500 text-white shadow-[0_8px_18px_-8px_rgba(109,93,246,0.7)]'
                  : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-gray-50 dark:bg-white/5 border-y border-gray-200/70 dark:border-white/10">
                {['Invoice', 'Organization', 'Amount', 'Issued', 'Due', 'Status'].map((h) => (
                  <th
                    key={h}
                    className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.06em] text-gray-400 dark:text-slate-500 whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50/70 dark:hover:bg-white/5 transition">
                  <td className="px-4 py-3 font-mono text-[12px] text-brand-600">{i.id}</td>
                  <td className="px-4 py-3 font-semibold text-gray-800 dark:text-slate-200">{i.org}</td>
                  <td className="px-4 py-3 text-gray-700 dark:text-slate-300">{money(i.amount)}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400 whitespace-nowrap">{i.issued}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400 whitespace-nowrap">{i.due}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md ${INVOICE_TONE[i.status]}`}>
                      {i.status}
                    </span>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400 dark:text-slate-500 text-[13px]">
                    No invoices with this status.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  )
}
