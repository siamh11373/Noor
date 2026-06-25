'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { toDateKey, parseDateKey } from '@/shared/date'
import { cn } from '@/shared/utils'

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** Sunday-first month grid cells (TasksMiniMonth is Monday-first; the panel
 *  date pill matches the rest of the task calendar which is Sunday-first). */
function buildSundayFirstCells(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1).getDay() // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d, 12, 0, 0, 0))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

/** Themed popover anchored to a trigger button. Click outside / Escape to
 *  close. Picking a day calls `onSelect(dateKey)` and the popover closes. */
export function MiniCalendarPopover({
  selectedDateKey,
  onSelect,
  onClose,
  className,
}: {
  selectedDateKey: string
  onSelect: (dateKey: string) => void
  onClose: () => void
  className?: string
}) {
  const initialDate = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey])
  const [anchor, setAnchor] = useState<Date>(() => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1, 12))
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const root = wrapRef.current
      if (!root) return
      if (root.contains(e.target as Node)) return
      onClose()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  const today = new Date()
  const cells = buildSundayFirstCells(anchor.getFullYear(), anchor.getMonth())
  const title = anchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  function shiftMonth(dir: -1 | 1) {
    setAnchor((a) => new Date(a.getFullYear(), a.getMonth() + dir, 1, 12))
  }

  return (
    <div
      ref={wrapRef}
      role="dialog"
      aria-label="Pick date"
      className={cn(
        'absolute left-0 top-full z-30 mt-1.5 w-[260px] rounded-xl border border-surface-border bg-surface-card p-3 shadow-[0_12px_32px_rgba(0,0,0,0.14)]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <p className="min-w-0 truncate text-[13px] font-semibold tracking-tight text-ink-primary">{title}</p>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary"
            aria-label="Previous month"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path d="M8.5 3.5L5 7l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink-primary"
            aria-label="Next month"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path d="M5.5 3.5L9 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {WEEKDAY_LABELS.map((d, i) => (
          <div key={`${d}-${i}`} className="pb-1 text-center text-[10px] font-semibold tabular-nums text-ink-ghost">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((cell, i) => {
          if (!cell) return <div key={`e-${i}`} className="h-8" aria-hidden />
          const key = toDateKey(cell)
          const isToday = isSameDay(cell, today)
          const isSelected = key === selectedDateKey
          return (
            <div key={key} className="flex h-8 items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  onSelect(key)
                  onClose()
                }}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-medium tabular-nums transition-[background-color,color,box-shadow] duration-150',
                  isSelected && 'bg-brand-400 text-white shadow-btn-primary',
                  !isSelected && isToday && 'bg-brand-50 text-brand-600 ring-1 ring-brand-400/35 dark:bg-brand-900/30 dark:text-brand-300',
                  !isSelected && !isToday && 'text-ink-primary hover:bg-surface-muted',
                )}
                aria-label={cell.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                aria-current={isSelected ? 'date' : undefined}
              >
                {cell.getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
