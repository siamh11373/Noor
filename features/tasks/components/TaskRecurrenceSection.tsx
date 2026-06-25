'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  defaultRecurrenceForPreset,
  formatRecurrenceSummary,
  hasActiveRecurrence,
} from '@/features/tasks/lib/task-recurrence'
import { CustomRecurrenceModal } from '@/features/tasks/components/CustomRecurrenceModal'
import { cn } from '@/shared/utils'
import type { CalendarTask, RecurrencePresetKind } from '@/shared/types'

const MENU_PRESETS: Array<{ key: RecurrencePresetKind | 'off'; label: string }> = [
  { key: 'off', label: 'Does not repeat' },
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'custom', label: 'Custom…' },
]

export function TaskRecurrenceSection({
  task,
  anchorDateKey,
  onPatch,
}: {
  task: CalendarTask
  anchorDateKey: string
  onPatch: (patch: Partial<Omit<CalendarTask, 'id'>>) => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    function shouldIgnoreClose(target: EventTarget | null) {
      const el = target as HTMLElement | null
      if (!el?.closest) return false
      if (el.closest('[data-task-block]') || el.closest('[data-task-day-grid]')) return true
      return false
    }
    function onDoc(e: PointerEvent) {
      if (shouldIgnoreClose(e.target)) return
      const el = wrapRef.current
      if (el && !el.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onDoc)
    return () => document.removeEventListener('pointerdown', onDoc)
  }, [menuOpen])

  const summary = formatRecurrenceSummary(task, anchorDateKey)

  const applyPreset = useCallback(
    (key: RecurrencePresetKind | 'off') => {
      if (key === 'off') {
        onPatch({ recurrence: undefined })
        setMenuOpen(false)
        return
      }
      if (key === 'custom') {
        setMenuOpen(false)
        setCustomOpen(true)
        return
      }
      const next = defaultRecurrenceForPreset(key, anchorDateKey)
      if (next) onPatch({ recurrence: next })
      setMenuOpen(false)
    },
    [anchorDateKey, onPatch],
  )

  return (
    <div className="flex gap-3 text-[13px] text-ink-secondary">
      <span className="mt-0.5 shrink-0 text-ink-ghost" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 12a8 8 0 0 1 13.657-5.657L20 8.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 4v4.5h-4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 12a8 8 0 0 1-13.657 5.657L4 15.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4 20v-4.5h4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div ref={wrapRef} className="relative min-w-0 flex-1">
        <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-ink-ghost">Repeat</label>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className={cn(
            'input-base flex w-full items-center justify-between gap-2 text-left text-[12px] font-medium text-ink-primary',
            menuOpen && 'ring-1 ring-brand-400/35',
          )}
          aria-expanded={menuOpen}
          aria-haspopup="listbox"
        >
          <span className="min-w-0 truncate">{summary}</span>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0 text-ink-muted">
            <path d="M3.5 5.25L7 8.75l3.5-3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {menuOpen && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 top-full z-[80] mt-1 max-h-[240px] overflow-auto rounded-xl border border-surface-border bg-surface-card py-1 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
          >
            {MENU_PRESETS.map((opt) => {
              const selected =
                (opt.key === 'off' && !hasActiveRecurrence(task)) ||
                (opt.key !== 'off' && task.recurrence?.preset === opt.key)
              return (
              <li key={opt.key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => applyPreset(opt.key)}
                  className={cn(
                    'flex w-full px-3 py-2 text-left text-[12px] transition-colors hover:bg-surface-muted/80',
                    opt.key === 'off' && !hasActiveRecurrence(task) && 'bg-brand-400/8 font-medium text-brand-600',
                    opt.key !== 'off' && task.recurrence?.preset === opt.key && 'bg-brand-400/8 font-medium text-brand-600',
                  )}
                >
                  {opt.label}
                </button>
              </li>
              )
            })}
          </ul>
        )}

      </div>

      <CustomRecurrenceModal
        open={customOpen}
        initial={task.recurrence}
        anchorDateKey={anchorDateKey}
        taskId={task.id}
        onCancel={() => setCustomOpen(false)}
        onDone={(rec) => {
          onPatch({ recurrence: rec })
          setCustomOpen(false)
        }}
      />
    </div>
  )
}
