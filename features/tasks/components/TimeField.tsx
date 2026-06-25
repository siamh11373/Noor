'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '@/shared/utils'
import { formatTimeDisplay, minutesToTime, timeToMinutes } from '@/features/tasks/lib/tasks-calendar'

const STEP_MIN = 15

/** Parse free-form time text. Accepts formats users actually type:
 *  "9", "9:30", "9pm", "9:30pm", "9:30 PM", "21:30", "1:23a".
 *  Returns "HH:MM" 24h or null if invalid. */
function parseTimeInput(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/\./g, '')
  if (!s) return null
  const m = s.match(/^(\d{1,2})(?::(\d{1,2}))?\s*(am|pm|a|p)?$/i)
  if (!m) return null
  let h = parseInt(m[1]!, 10)
  const min = m[2] ? parseInt(m[2]!, 10) : 0
  const period = m[3]?.[0]
  if (Number.isNaN(h) || Number.isNaN(min) || min >= 60 || h < 0) return null
  if (period === 'p') {
    if (h < 12) h += 12
  } else if (period === 'a') {
    if (h === 12) h = 0
  }
  if (h >= 24) return null
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

/** Compact duration label matching Google Calendar's style:
 *  45 → "45 mins", 60 → "1 hr", 90 → "1.5 hrs", 75 → "1 hr 15 mins". */
function formatDurationCompact(min: number): string {
  if (min <= 0) return ''
  if (min < 60) return `${min} mins`
  const h = Math.floor(min / 60)
  const m = min % 60
  if (m === 0) return `${h} ${h === 1 ? 'hr' : 'hrs'}`
  if (m === 30) return `${h + 0.5} hrs`
  return `${h} ${h === 1 ? 'hr' : 'hrs'} ${m} mins`
}

/** On-theme time picker. Single-click selects the field's text and opens a
 *  scrollable list of 15-min options (Enter / click commits, Escape reverts).
 *  Double-click drops the cursor in for free-form typing. When
 *  `referenceTime` is set (the End field), each option appends the
 *  resulting duration in parentheses, e.g. "2:00 PM (1 hr)". */
export function TimeField({
  value,
  onChange,
  className,
  ariaLabel,
  referenceTime,
}: {
  /** 24h "HH:MM". */
  value: string
  onChange: (next: string) => void
  className?: string
  ariaLabel?: string
  /** When provided, dropdown options show duration relative to this start
   *  time (overnight = wrap-around). Used by the End field. */
  referenceTime?: string
}) {
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState(() => formatTimeDisplay(value))
  const listboxId = useId()
  const optionBaseId = useId()
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) setInputValue(formatTimeDisplay(value))
  }, [value, open])

  const options = useMemo(() => {
    const refMins = referenceTime != null ? timeToMinutes(referenceTime) : null
    const list: Array<{ time: string; label: string; mins: number }> = []
    if (refMins != null) {
      // End-time list: order by duration ascending so the shortest options
      // (15 mins, 30 mins, …) sit at the top and the wrap-around overnight
      // entries land at the bottom.
      for (let dur = STEP_MIN; dur < 24 * 60; dur += STEP_MIN) {
        const m = (refMins + dur) % (24 * 60)
        const t = minutesToTime(m)
        const label = `${formatTimeDisplay(t)} (${formatDurationCompact(dur)})`
        list.push({ time: t, label, mins: m })
      }
    } else {
      for (let m = 0; m < 24 * 60; m += STEP_MIN) {
        const t = minutesToTime(m)
        list.push({ time: t, label: formatTimeDisplay(t), mins: m })
      }
    }
    return list
  }, [referenceTime])

  const valueMins = timeToMinutes(value)
  const activeOptionId = `${optionBaseId}-${value}`

  function commit(text: string) {
    const parsed = parseTimeInput(text)
    if (parsed) {
      if (parsed !== value) onChange(parsed)
      setInputValue(formatTimeDisplay(parsed))
    } else {
      setInputValue(formatTimeDisplay(value))
    }
    setOpen(false)
  }

  function pickOption(time: string) {
    onChange(time)
    setInputValue(formatTimeDisplay(time))
    setOpen(false)
    inputRef.current?.blur()
  }

  // Auto-scroll the currently-selected option into view when opening.
  useEffect(() => {
    if (!open) return
    const list = listRef.current
    if (!list) return
    const sel = list.querySelector<HTMLElement>('[data-selected="true"]')
    if (sel) {
      sel.scrollIntoView({ block: 'center' })
    } else {
      // Closest option to current value (e.g. when value isn't on a 15-min grid).
      const closest = list.querySelector<HTMLElement>(`[data-time="${minutesToTime(Math.round(valueMins / STEP_MIN) * STEP_MIN % (24 * 60))}"]`)
      closest?.scrollIntoView({ block: 'center' })
    }
  }, [open, valueMins])

  // Outside-click commit & Escape revert.
  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      const root = wrapRef.current
      if (!root || root.contains(e.target as Node)) return
      commit(inputValue)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setInputValue(formatTimeDisplay(value))
        setOpen(false)
        inputRef.current?.blur()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inputValue, value])

  return (
    <div ref={wrapRef} className={cn('relative', className)}>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        value={inputValue}
        aria-label={ariaLabel ?? 'Time'}
        aria-autocomplete="none"
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open ? activeOptionId : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        spellCheck={false}
        autoComplete="off"
        onFocus={(e) => {
          e.currentTarget.select()
          setOpen(true)
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit(inputValue)
            inputRef.current?.blur()
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const dir = e.key === 'ArrowDown' ? 1 : -1
            const idx = Math.max(0, options.findIndex((o) => o.mins >= valueMins))
            const nextIdx = (idx + dir + options.length) % options.length
            const nextTime = options[nextIdx]!.time
            onChange(nextTime)
            setInputValue(formatTimeDisplay(nextTime))
            setOpen(true)
          }
        }}
        className={cn(
          'input-base w-full whitespace-nowrap px-2 py-2 text-[12px] font-medium tabular-nums',
          open && 'border-brand-400 ring-1 ring-brand-400/20',
        )}
      />

      {open && (
        <div
          id={listboxId}
          ref={listRef}
          role="listbox"
          className={cn(
            'absolute left-0 top-full z-30 mt-1 max-h-[220px] overflow-y-auto rounded-xl border border-surface-border bg-surface-card py-1 shadow-[0_8px_28px_rgba(0,0,0,0.14)]',
            referenceTime != null ? 'min-w-max' : 'w-full min-w-max',
          )}
        >
          {options.map((opt) => {
            const isSel = opt.mins === valueMins
            return (
              <button
                key={opt.time}
                id={`${optionBaseId}-${opt.time}`}
                type="button"
                role="option"
                aria-selected={isSel}
                data-selected={isSel ? 'true' : undefined}
                data-time={opt.time}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pickOption(opt.time)}
                className={cn(
                  'block w-full whitespace-nowrap px-3 py-1.5 text-left text-[12px] tabular-nums transition-colors',
                  isSel
                    ? 'bg-brand-400/15 font-medium text-brand-600'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
