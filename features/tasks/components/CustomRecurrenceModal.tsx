'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/shared/utils'
import { RecurrenceEndDatePicker } from '@/features/tasks/components/RecurrenceEndDatePicker'
import type { CalendarTaskRecurrence, RecurrenceFrequencyUnit } from '@/shared/types'

const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function defaultDraft(initial: CalendarTaskRecurrence | undefined, anchorDateKey: string): CalendarTaskRecurrence {
  if (initial && initial.preset === 'custom') return { ...initial }
  const anchor = new Date(`${anchorDateKey}T12:00:00`)
  return {
    preset: 'custom',
    interval: 1,
    frequencyUnit: 'week',
    byWeekday: [anchor.getDay()],
    end: 'never',
  }
}

/** Centered modal with dim backdrop containing the custom recurrence form
 *  (interval, frequency, weekdays, end condition). Mirrors the shape of
 *  Google Calendar's "Custom recurrence" dialog. Commits via `onDone(rec)`;
 *  `onCancel` discards the draft. */
export function CustomRecurrenceModal({
  open,
  initial,
  anchorDateKey,
  taskId,
  onDone,
  onCancel,
}: {
  open: boolean
  initial: CalendarTaskRecurrence | undefined
  anchorDateKey: string
  taskId: string
  onDone: (rec: CalendarTaskRecurrence) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<CalendarTaskRecurrence>(() => defaultDraft(initial, anchorDateKey))
  const [mounted, setMounted] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (open) setDraft(defaultDraft(initial, anchorDateKey))
  }, [open, initial, anchorDateKey])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onCancel()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, onCancel])

  const patch = useCallback((p: Partial<CalendarTaskRecurrence>) => {
    setDraft((d) => ({ ...d, ...p }))
  }, [])

  const toggleWeekday = (dow: number) => {
    if (draft.frequencyUnit !== 'week') return
    const set = new Set(draft.byWeekday ?? [])
    if (set.has(dow)) set.delete(dow)
    else set.add(dow)
    const next = Array.from(set).sort((a, b) => a - b)
    patch({ byWeekday: next.length ? next : [dow] })
  }

  if (!open || !mounted || typeof document === 'undefined') return null

  const node = (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom recurrence"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onCancel}
        aria-hidden
      />

      <div
        ref={cardRef}
        className={cn(
          'relative z-[1] w-[min(420px,calc(100vw-2rem))]',
          'rounded-2xl border border-surface-border bg-surface-card shadow-[0_18px_48px_rgba(0,0,0,0.18)]',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-surface-border px-5 py-3">
          <h2 className="text-[15px] font-semibold text-ink-primary">Custom recurrence</h2>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-medium text-ink-secondary">Repeat every</span>
            <input
              type="number"
              min={1}
              max={99}
              value={draft.interval}
              onChange={(e) => {
                const n = Math.max(1, Math.min(99, Number(e.target.value) || 1))
                patch({ interval: n })
              }}
              className="input-base w-16 text-center text-[12px]"
            />
            <select
              value={draft.frequencyUnit}
              onChange={(e) => {
                const frequencyUnit = e.target.value as RecurrenceFrequencyUnit
                const p: Partial<CalendarTaskRecurrence> = { frequencyUnit }
                if (frequencyUnit === 'week' && (!draft.byWeekday?.length)) {
                  const anchor = new Date(`${anchorDateKey}T12:00:00`)
                  p.byWeekday = [anchor.getDay()]
                }
                patch(p)
              }}
              className="input-base min-w-[6rem] flex-1 text-[12px]"
            >
              <option value="day">day(s)</option>
              <option value="week">week(s)</option>
              <option value="month">month(s)</option>
              <option value="year">year(s)</option>
            </select>
          </div>

          {draft.frequencyUnit === 'week' && (
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-ghost">Repeat on</p>
              <div className="flex flex-wrap gap-1.5">
                {DOW_LABELS.map((label, i) => {
                  const active = (draft.byWeekday ?? []).includes(i)
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => toggleWeekday(i)}
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold transition-colors',
                        active
                          ? 'bg-brand-400 text-white'
                          : 'bg-surface-card text-ink-muted ring-1 ring-surface-border hover:text-ink-secondary',
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-ink-ghost">Ends</p>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-[12px]">
                <input
                  type="radio"
                  name={`rec-end-${taskId}`}
                  checked={draft.end === 'never'}
                  onChange={() => patch({ end: 'never', untilDate: undefined })}
                  className="h-4 w-4 accent-brand-500"
                />
                <span className="text-ink-secondary">Never</span>
              </label>
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-[12px]">
                  <input
                    type="radio"
                    name={`rec-end-${taskId}`}
                    checked={draft.end === 'until_date'}
                    onChange={() => {
                      const p: Partial<CalendarTaskRecurrence> = { end: 'until_date' }
                      if (!draft.untilDate) {
                        const d = new Date(`${anchorDateKey}T12:00:00`)
                        d.setMonth(d.getMonth() + 3)
                        p.untilDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                      }
                      patch(p)
                    }}
                    className="h-4 w-4 accent-brand-500"
                  />
                  <span className="text-ink-secondary">On date</span>
                </label>
                <div className="pl-7">
                  <RecurrenceEndDatePicker
                    value={draft.untilDate}
                    disabled={draft.end !== 'until_date'}
                    onChange={(iso) => patch({ untilDate: iso })}
                    onClearToNever={() => patch({ end: 'never', untilDate: undefined })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-[12px]">
                  <input
                    type="radio"
                    name={`rec-end-${taskId}`}
                    checked={draft.end === 'after_count'}
                    onChange={() =>
                      patch({
                        end: 'after_count',
                        afterCount: draft.afterCount != null && draft.afterCount >= 1 ? draft.afterCount : 10,
                      })
                    }
                    className="h-4 w-4 accent-brand-500"
                  />
                  <span className="text-ink-secondary">After</span>
                </label>
                <div className="flex flex-wrap items-center gap-2 pl-7">
                  <input
                    type="number"
                    min={1}
                    max={999}
                    disabled={draft.end !== 'after_count'}
                    value={draft.afterCount ?? 10}
                    onChange={(e) => patch({ afterCount: Math.max(1, Math.min(999, Number(e.target.value) || 1)) })}
                    className="input-base w-16 text-center text-[12px] disabled:opacity-45"
                  />
                  <span className="text-[11px] text-ink-muted">occurrences</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-surface-border px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-4 py-1.5 text-[12px] font-medium text-ink-secondary hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onDone(draft)}
            className="btn-primary rounded-full px-5 py-1.5 text-[12px] font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )

  return createPortal(node, document.body)
}
