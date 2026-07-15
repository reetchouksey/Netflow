import React from 'react'
import Card from './Card'

// Modern data table: rounded card container, sticky header row, clear row
// dividers, hover rows, optional zebra striping.
// `columns`: [{ key, label, className, cellClassName, render(row) }]
export default function Table({ columns, rows, rowKey = (r, i) => r.id || r._id || i, onRowClick, onRowDoubleClick, empty, zebra = false, className = '' }) {
  return (
    <Card className={`overflow-hidden ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-2 border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-white/5 backdrop-blur">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`sticky top-0 z-10 bg-gray-50/80 dark:bg-[#141d33]/90 backdrop-blur px-5 py-3.5 text-[11px] font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap ${col.className || ''}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-white/10">
            {rows.length === 0 && empty ? (
              <tr>
                <td colSpan={columns.length}>{empty}</td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr
                  key={rowKey(row, i)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onDoubleClick={onRowDoubleClick ? () => onRowDoubleClick(row) : undefined}
                  className={`transition-colors duration-150 ease-in-out ${zebra && i % 2 === 1 ? 'bg-gray-50/60 dark:bg-white/[0.02]' : ''} ${(onRowClick || onRowDoubleClick) ? 'cursor-pointer hover:bg-brand-500/5 dark:hover:bg-white/5' : 'hover:bg-gray-50/70 dark:hover:bg-white/5'}`}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={`px-5 py-4 text-sm text-gray-700 dark:text-slate-300 ${col.cellClassName || ''}`}>
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

// Shared pagination bar. Preferred API: totalItems + itemsPerPage + currentPage
// + onPageChange (shows "Showing X-Y of Z"). Also accepts the legacy
// page/totalPages/onPage API (server-side callers like AuditLog) for back-compat.
export function Pagination({
  totalItems,
  itemsPerPage = 10,
  currentPage,
  onPageChange,
  page,
  totalPages: totalPagesProp,
  onPage,
  className = '',
}) {
  const cur = currentPage ?? page ?? 1
  const total = totalPagesProp ?? Math.max(1, Math.ceil((totalItems || 0) / itemsPerPage))
  const change = onPageChange || onPage
  if (!total || total <= 1) return null

  const go = (p) => { if (p >= 1 && p <= total && p !== cur) change?.(p) }

  // Numbered pages, truncated with ellipsis when there are more than 7.
  const pages = []
  if (total <= 7) {
    for (let i = 1; i <= total; i += 1) pages.push(i)
  } else {
    pages.push(1)
    if (cur > 3) pages.push('start-…')
    for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i += 1) pages.push(i)
    if (cur < total - 2) pages.push('end-…')
    pages.push(total)
  }

  const btn = 'min-w-[34px] h-8 px-2 inline-flex items-center justify-center text-xs font-semibold rounded-lg border transition disabled:opacity-40 disabled:cursor-not-allowed'
  const idle = 'border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-white/10'
  const active = 'border-brand-500 bg-brand-500 text-white shadow-sm'

  const start = totalItems != null ? (totalItems === 0 ? 0 : (cur - 1) * itemsPerPage + 1) : null
  const end = totalItems != null ? Math.min(cur * itemsPerPage, totalItems) : null

  return (
    <div className={`mt-3 flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#111a2e] border border-gray-200 dark:border-white/10 rounded-xl ${className}`}>
      {totalItems != null ? (
        <p className="text-xs text-gray-500 dark:text-slate-400">
          Showing <span className="font-semibold text-gray-700 dark:text-slate-200">{start}-{end}</span> of{' '}
          <span className="font-semibold text-gray-700 dark:text-slate-200">{totalItems}</span>
        </p>
      ) : (
        <p className="text-xs text-gray-500 dark:text-slate-400">
          Page <span className="font-semibold text-gray-700 dark:text-slate-200">{cur}</span> of{' '}
          <span className="font-semibold text-gray-700 dark:text-slate-200">{total}</span>
        </p>
      )}
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => go(cur - 1)} disabled={cur <= 1} className={`${btn} ${idle}`} aria-label="Previous page">
          Prev
        </button>
        {pages.map((p) => (typeof p === 'number' ? (
          <button
            key={p}
            type="button"
            onClick={() => go(p)}
            aria-current={p === cur ? 'page' : undefined}
            aria-label={`Page ${p}`}
            className={`${btn} ${p === cur ? active : idle}`}
          >
            {p}
          </button>
        ) : (
          <span key={p} className="px-1 text-gray-400 dark:text-slate-500 select-none" aria-hidden="true">…</span>
        )))}
        <button type="button" onClick={() => go(cur + 1)} disabled={cur >= total} className={`${btn} ${idle}`} aria-label="Next page">
          Next
        </button>
      </div>
    </div>
  )
}
