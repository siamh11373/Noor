'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Maximize2 } from 'lucide-react'
import { toDateKey } from '@/shared/date'
import { useSalahStore, mondayStr } from '@/store'
import { usePrayerTimes } from '@/features/faith/hooks/usePrayerTimes'
import { useCompletionSound } from '@/shared/hooks/useCompletionSound'
import { useWeeklyScore, useScoreHistory } from '@/shared/hooks/useWeeklyScore'
import { getWeekDateStrings } from '@/shared/scoring/score'
import { PRAYER_ORDER } from '@/features/faith/lib/prayers'
import { expandCalendarTasksForDateKeys } from '@/features/tasks/lib/task-recurrence'
import {
  CommandCenterGrid,
  DashboardPanel,
  ProgressBar,
  ScoreRing,
} from '@/shared/ui'
import { TasksForToday } from '@/features/faith/components/TasksForToday'
import { PrayerIcon } from '@/features/faith/components/PrayerIcon'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { cn } from '@/shared/utils'
import { useFaithShortcuts } from '@/features/faith/hooks/useFaithShortcuts'
import { useAuth } from '@/features/auth/providers/AuthContext'
import { ProfileAvatar } from '@/features/account/components/ProfileAvatar'
import type { AccentColor, QuranEntry } from '@/shared/types'

type WeekQuranRow = QuranEntry & { logDate: string }

function FaithExpandTrigger({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-surface-border/80 bg-surface-raised/70 text-ink-ghost transition-colors hover:border-surface-border hover:bg-surface-muted/50 hover:text-ink-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/30"
    >
      <Maximize2 className="h-3 w-3" strokeWidth={2} aria-hidden />
    </button>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   CENTER — PRAYER CHECK-IN (compact)
   ═══════════════════════════════════════════════════════════════════════════════ */

function PrayerButtons() {
  const { getDailyLog, togglePrayer } = useSalahStore()
  const { prayerTimes, nextPrayer } = usePrayerTimes()
  const log = getDailyLog()
  const playSound = useCompletionSound()
  const [animatingPrayers, setAnimatingPrayers] = useState<Set<string>>(new Set())
  const [now, setNow] = useState<Date>(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  const [lockHintFor, setLockHintFor] = useState<typeof PRAYER_ORDER[number] | null>(null)

  function handleToggle(name: typeof PRAYER_ORDER[number], locked: boolean) {
    if (locked) {
      setLockHintFor(name)
      setTimeout(() => {
        setLockHintFor((curr) => (curr === name ? null : curr))
      }, 1500)
      return
    }
    const alreadyPrayed = log.prayers[name]
    if (!alreadyPrayed) {
      playSound()
      setAnimatingPrayers((prev) => new Set(prev).add(name))
      setTimeout(() => {
        setAnimatingPrayers((prev) => {
          const next = new Set(prev)
          next.delete(name)
          return next
        })
      }, 620)
    }
    togglePrayer(name)
  }

  return (
    <div className="grid grid-cols-5 gap-1.5 xl:gap-1">
      {PRAYER_ORDER.map((name) => {
        const pt = prayerTimes.find((p) => p.name === name)
        const prayed = log.prayers[name]
        const isNext = nextPrayer?.name === name
        const isAnimating = animatingPrayers.has(name)
        const hasStarted = !!(pt?.time && now.getTime() >= pt.time.getTime())
        const locked = !prayed && !hasStarted
        const showLockHint = lockHintFor === name
        const lockTooltip = locked
          ? pt?.time
            ? `Available at ${pt.formattedTime}`
            : 'Prayer time unavailable'
          : undefined

        return (
          <button
            key={name}
            onClick={() => handleToggle(name, locked)}
            aria-disabled={locked || undefined}
            title={lockTooltip}
            style={{ overflow: 'visible' }}
            className={cn(
              'relative flex flex-col items-center rounded-xl border-[1.5px] transition-all',
              'py-2.5 px-2 xl:rounded-lg xl:py-1.5 xl:px-1',
              !locked && 'active:scale-[.97]',
              prayed
                ? 'bg-faith-light border-faith-border'
                : isNext
                  ? 'bg-brand-50 border-brand-300'
                  : 'bg-surface-card border-surface-border hover:border-ink-ghost',
              locked && 'cursor-not-allowed opacity-80 hover:border-surface-border',
              isAnimating && 'noor-completing',
            )}
          >
            {isAnimating && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-xl noor-check-ripple"
                style={{ border: '1.5px solid rgb(var(--faith-border))', transformOrigin: 'center' }}
              />
            )}
            {isNext && !prayed && (
              <span className="absolute -top-px left-1/2 -translate-x-1/2 bg-brand-400 text-white text-[10px] font-bold px-2 py-0.5 rounded-b-md tracking-wide whitespace-nowrap">
                NEXT {pt ? `· ${pt.formattedTime}` : ''}
              </span>
            )}
            <div
              className={cn(
                'mb-1.5 flex items-center justify-center rounded-full border-2 transition-all',
                'h-8 w-8 xl:mb-1 xl:h-7 xl:w-7',
                prayed
                  ? 'bg-faith border-faith text-white'
                  : isNext
                    ? 'border-brand-300 text-brand-400'
                    : locked
                      ? 'border-surface-border text-ink-ghost'
                      : 'border-surface-border text-ink-muted',
              )}
            >
              {prayed ? (
                <svg width="11" height="13" viewBox="0 0 11 13" fill="none">
                  <path
                    d="M2 6.5l2.5 2.5 5-5"
                    stroke="white"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={12}
                    strokeDasharray={12}
                    className={isAnimating ? 'noor-check-draw' : undefined}
                  />
                </svg>
              ) : locked ? (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <rect x="4" y="11" width="16" height="9" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
              ) : (
                <PrayerIcon prayer={name} className="h-[18px] w-[18px] xl:h-4 xl:w-4" />
              )}
            </div>
            <span
              className={cn(
                'text-[12px] font-semibold leading-tight xl:text-[11px]',
                prayed
                  ? 'text-faith-text'
                  : isNext
                    ? 'text-brand-400'
                    : locked
                      ? 'text-ink-ghost'
                      : 'text-ink-secondary',
              )}
            >
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </span>
            <span
              className={cn(
                'text-[10px] tabular-nums leading-tight xl:text-[9px]',
                showLockHint ? 'text-brand-500 font-medium' : 'text-ink-ghost',
              )}
            >
              {showLockHint
                ? pt?.time
                  ? `Available at ${pt.formattedTime}`
                  : 'Time unavailable'
                : (pt?.formattedTime ?? '--:--')}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   CENTER — QURAN LOG
   ═══════════════════════════════════════════════════════════════════════════════ */

function QuranWeekEntriesList({
  entries,
  className,
}: {
  entries: WeekQuranRow[]
  className?: string
}) {
  if (entries.length === 0) {
    return (
      <div className="text-center py-3 text-[12px] text-ink-ghost border border-dashed border-surface-border rounded-xl">
        Add one private Quran note when something stays with you.
      </div>
    )
  }
  const newestFirst = [...entries].reverse()
  return (
    <ul className={cn('space-y-1.5', className)}>
      {newestFirst.map((entry) => (
        <li
          key={entry.id}
          className="flex items-start gap-2.5 px-3 py-2 bg-surface-raised rounded-lg border border-surface-border"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0 mt-1.5" />
          <div className="flex-1 min-w-0 text-[12px] text-ink-secondary break-words">{entry.text}</div>
          <span className="text-[10px] text-ink-ghost shrink-0 tabular-nums">{entry.logDate.slice(5)}</span>
        </li>
      ))}
    </ul>
  )
}

function QuranLog({ entries }: { entries: WeekQuranRow[] }) {
  const { addQuranEntry } = useSalahStore()
  const [text, setText] = useState('')

  function handleAdd() {
    if (!text.trim()) return
    addQuranEntry({ text: text.trim(), minutes: 0, date: toDateKey(new Date()) })
    setText('')
  }

  return (
    <div>
      <div className="mb-2 flex gap-1.5 xl:mb-1.5">
        <input
          id="faith-quran-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Reading note…"
          className="input-base min-h-0 py-2 text-[13px] xl:py-1.5 xl:text-[12px]"
        />
        <button type="button" onClick={handleAdd} className="btn-primary shrink-0 px-3 py-2 xl:px-2.5 xl:py-1.5">
          +
        </button>
      </div>
      <QuranWeekEntriesList
        entries={entries}
        className="max-h-[11rem] overflow-y-auto overscroll-contain pr-0.5 xl:max-h-[4.5rem] xl:overflow-hidden xl:pr-0"
      />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   LEFT SIDEBAR — WEEKLY RHYTHM CARD
   ═══════════════════════════════════════════════════════════════════════════════ */

function WeeklyRhythmCard({
  score,
  quranMinutes,
  weekRange,
  tasksDone,
  tasksTotal,
  fitnessCount,
}: {
  score: ReturnType<typeof useWeeklyScore>
  quranMinutes: number
  weekRange: string
  tasksDone: number
  tasksTotal: number
  fitnessCount: number
}) {
  const rows: [string, number][] = [
    ['Prayer', score.pillars.faith],
    ['Quran', quranMinutes ? Math.min(Math.round((quranMinutes / 60) * 100), 100) : 0],
  ]

  return (
    <div className="rounded-2xl border border-surface-border bg-surface-card p-3 shadow-sm">
      <div className="mb-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
        <ScoreRing score={score.total} size={40} strokeWidth={3.5} className="shrink-0" />
        <div className="min-w-0 flex flex-col justify-center gap-0.5">
          <p className="text-[11px] font-semibold leading-snug text-ink-primary break-words">
            Private weekly rhythm
          </p>
          <p className="text-[9px] leading-tight text-ink-ghost">{weekRange} · for your reflection</p>
        </div>
      </div>
      <div className="space-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,2.5rem)_minmax(0,1fr)_1.25rem] items-center gap-x-1.5 gap-y-0">
            <span className="text-[9px] font-medium leading-tight text-ink-muted">{label}</span>
            <ProgressBar value={value} color="bg-brand-400" height="h-1" className="min-w-0" />
            <span className="text-right text-[9px] font-semibold tabular-nums text-ink-primary">{value}</span>
          </div>
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <Link
          href="/tasks"
          className="flex flex-col items-start gap-0 rounded-lg border border-surface-border bg-tasks-light/40 px-2 py-1.5 transition-colors hover:bg-tasks-light"
        >
          <span className="text-[9px] font-semibold uppercase tracking-wide text-tasks-text">Tasks</span>
          <span className="text-[12px] font-semibold tabular-nums leading-none text-ink-primary">
            {tasksDone}/{tasksTotal}
          </span>
        </Link>
        <Link
          href="/fitness"
          className="flex flex-col items-start gap-0 rounded-lg border border-surface-border bg-fitness-light/40 px-2 py-1.5 transition-colors hover:bg-fitness-light"
        >
          <span className="text-[9px] font-semibold uppercase tracking-wide text-fitness-text">Fitness</span>
          <span className="text-[12px] font-semibold tabular-nums leading-none text-ink-primary">{fitnessCount}</span>
        </Link>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   LEFT SIDEBAR — COMPACT PRAYER HEAT MAP
   ═══════════════════════════════════════════════════════════════════════════════ */

function CompactPrayerHeatMap() {
  const { dailyLogs } = useSalahStore()
  const dates = getWeekDateStrings()
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const todayStr = toDateKey(new Date())
  const todayIdx = dates.indexOf(todayStr)

  const rhythmDays = useMemo(() => {
    let count = 0
    const today = new Date()
    for (let i = 0; i < 365; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = toDateKey(d)
      const log = dailyLogs[key]
      if (!log) break
      const allFive = PRAYER_ORDER.every((p) => log.prayers[p])
      if (!allFive) break
      count++
    }
    return count
  }, [dailyLogs])

  return (
    <div className="rounded-2xl border border-surface-border bg-surface-card p-2.5 shadow-sm">
      <div className="mb-1.5 flex items-baseline justify-between gap-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-ghost">Prayer rhythm</p>
        <span
          className={cn(
            'rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums',
            rhythmDays > 0 ? 'bg-faith-light/80 text-faith-text' : 'bg-surface-raised text-ink-ghost',
          )}
          title={
            rhythmDays === 0
              ? 'No full-day rhythm marked yet'
              : `${rhythmDays} day${rhythmDays === 1 ? '' : 's'} with all five prayers marked`
          }
        >
          {rhythmDays}
        </span>
      </div>
      <div
        className="grid"
        style={{ gridTemplateColumns: '18px repeat(7, 1fr)', gap: '2px', alignItems: 'center' }}
      >
        <div />
        {days.map((d, i) => (
          <div
            key={i}
            className={cn(
              'pb-0.5 text-center text-[8px]',
              i === todayIdx ? 'font-semibold text-brand-400' : 'text-ink-ghost',
            )}
          >
            {d}
          </div>
        ))}
        {PRAYER_ORDER.map((prayer) => (
          <div key={prayer} className="contents">
            <div className="pr-0.5 text-right text-[8px] text-ink-ghost">
              {prayer.charAt(0).toUpperCase() + prayer.charAt(1)}
            </div>
            {dates.map((date, i) => {
              const prayed = dailyLogs[date]?.prayers[prayer]
              const isFuture = date > todayStr
              return (
                <div
                  key={`${prayer}-${i}`}
                  className="aspect-square rounded-[1.5px]"
                  style={{
                    background: prayed
                      ? 'var(--chart-success)'
                      : isFuture
                        ? 'rgb(var(--surface-raised))'
                        : 'var(--chart-track)',
                    border: isFuture ? '1px solid rgb(var(--surface-border))' : undefined,
                  }}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   LEFT SIDEBAR — MINI 4-WEEK TREND
   ═══════════════════════════════════════════════════════════════════════════════ */

function MiniTrendChart() {
  const history = useScoreHistory(4)
  return (
    <div className="flex h-[3.25rem] shrink-0 flex-col justify-end rounded-2xl border border-surface-border bg-surface-card px-2.5 pb-2 pt-1.5 shadow-sm">
      <div className="mb-1 flex shrink-0 items-baseline justify-between">
        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-ghost">4-wk</p>
        <span className="text-[10px] tabular-nums text-ink-muted">{history.at(-1) ?? 0}</span>
      </div>
      <div className="flex h-9 items-end gap-1">
        {history.map((value, index) => {
          const isCurrent = index === history.length - 1
          return (
            <div
              key={index}
              className="min-h-[4px] flex-1 rounded-t-[2px]"
              style={{
                height: `${Math.max(value, 8)}%`,
                background: isCurrent ? 'var(--chart-brand)' : 'var(--trend-bar)',
                opacity: isCurrent ? 1 : 0.55,
              }}
            />
          )
        })}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   RIGHT SIDEBAR — ACCOUNTABILITY (cap 3)
   ═══════════════════════════════════════════════════════════════════════════════ */

const ACCENT_PROGRESS: Record<AccentColor, string> = {
  brand: 'bg-brand-400',
  faith: 'bg-faith',
  tasks: 'bg-tasks',
  fitness: 'bg-fitness',
  family: 'bg-family',
}

const ACCENT_SCORE_PILL: Record<AccentColor, string> = {
  brand: 'bg-brand-100 text-brand-500',
  faith: 'bg-faith-light text-faith-text',
  tasks: 'bg-tasks-light text-tasks-text',
  fitness: 'bg-fitness-light text-fitness-text',
  family: 'bg-family-light text-family-text',
}

function TrendChip({ delta }: { delta: number }) {
  if (delta === 0) {
    return <span className="text-[10px] tabular-nums text-ink-ghost">=</span>
  }
  const positive = delta > 0
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
        positive ? 'bg-faith-light/60 text-faith-text' : 'bg-fitness-light/50 text-fitness-text',
      )}
    >
      {positive ? '▲' : '▼'}
      {Math.abs(delta)}
    </span>
  )
}

function ScoreboardRow({
  name,
  avatarUrl,
  accent,
  score,
  trendDelta,
  isSelf,
  dense,
}: {
  name: string
  avatarUrl: string | null
  accent: AccentColor | null
  score: number | null
  trendDelta: number
  isSelf?: boolean
  dense?: boolean
}) {
  const safeAccent = accent ?? 'brand'
  const value = score ?? 0
  return (
    <div
      className={cn(
        'flex items-center rounded-xl border',
        dense ? 'gap-1.5 px-2 py-1.5' : 'gap-2.5 px-2.5 py-2',
        isSelf
          ? 'border-brand-200 bg-brand-50/50'
          : 'border-surface-border bg-surface-raised',
      )}
    >
      <ProfileAvatar name={name} avatarUrl={avatarUrl} accent={safeAccent} size={dense ? 26 : 32} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span
            className={cn(
              'truncate font-medium text-ink-primary',
              dense ? 'text-[11px]' : 'text-[12.5px]',
            )}
          >
            {isSelf ? 'You' : name}
          </span>
          <TrendChip delta={trendDelta} />
        </div>
        <div
          className={cn(
            'mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-border/60',
            dense && 'mt-0.5 h-1',
          )}
        >
          <div
            className={cn('h-full rounded-full transition-all', ACCENT_PROGRESS[safeAccent])}
            style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
          />
        </div>
      </div>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full font-bold tabular-nums',
          dense ? 'h-7 min-w-[1.75rem] px-1 text-[11px]' : 'h-8 min-w-[2rem] px-1.5 text-[12px]',
          ACCENT_SCORE_PILL[safeAccent],
        )}
      >
        {score ?? '—'}
      </span>
    </div>
  )
}

function AccountabilityPanel({
  className,
  peersLimit,
  dense,
}: {
  className?: string
  /** When set, only this many peers render after “You” (expand shows all). */
  peersLimit?: number
  dense?: boolean
}) {
  const peers = useSalahStore((s) => s.accountabilityPeers)
  const { profile } = useAuth()
  const score = useWeeklyScore()

  const sortedPeers = useMemo(
    () => [...peers].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
    [peers],
  )
  const capped =
    peersLimit != null ? sortedPeers.slice(0, peersLimit) : sortedPeers
  const hiddenPeerCount =
    peersLimit != null ? Math.max(0, sortedPeers.length - capped.length) : 0

  return (
    <div className={cn('space-y-1.5', dense && 'space-y-1', className)}>
      <ScoreboardRow
        dense={dense}
        isSelf
        name={profile?.display_name || 'You'}
        avatarUrl={profile?.avatar_url ?? null}
        accent={profile?.accent_color ?? 'brand'}
        score={score.total}
        trendDelta={0}
      />

      {sortedPeers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-surface-border px-2 py-2 text-center xl:px-2 xl:py-2">
          <p className="text-[11px] text-ink-ghost xl:text-[10px]">
            Pair up so you can encourage each other.
          </p>
          <Link
            href="/circles"
            className="mt-1 inline-block text-[11px] font-semibold text-brand-500 hover:text-brand-600 xl:text-[10px]"
          >
            Invite →
          </Link>
        </div>
      ) : (
        <>
          {capped.map((peer) => (
            <ScoreboardRow
              key={peer.id}
              dense={dense}
              name={peer.displayName}
              avatarUrl={peer.avatarUrl}
              accent={peer.accentColor}
              score={peer.score}
              trendDelta={peer.trendDelta}
            />
          ))}
          {hiddenPeerCount > 0 ? (
            <p className="text-center text-[9px] text-ink-ghost">+{hiddenPeerCount} in expand</p>
          ) : null}
        </>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   RIGHT SIDEBAR — INSPIRING HADITH
   ═══════════════════════════════════════════════════════════════════════════════ */

const HADITHS: { english: string; source: string }[] = [
  {
    english: 'The best of deeds are those done regularly, even if they are few.',
    source: 'Sahih al-Bukhari and Sahih Muslim; translation wording varies.',
  },
  {
    english: 'Whoever believes in Allah and the Last Day should speak good or keep silent.',
    source: 'Sahih al-Bukhari and Sahih Muslim; translation wording varies.',
  },
  {
    english: 'Make things easy, do not make them difficult. Give glad tidings and do not drive people away.',
    source: 'Sahih al-Bukhari; translation wording varies.',
  },
  {
    english: 'The strong man is not one who wrestles others down; the strong man is one who controls himself when angry.',
    source: 'Sahih al-Bukhari and Sahih Muslim; translation wording varies.',
  },
  {
    english: 'Be in this world as if you were a stranger or a traveler.',
    source: 'Sahih al-Bukhari; translation wording varies.',
  },
  {
    english: 'Religion is ease, and no one makes the religion hard upon himself except that it overwhelms him.',
    source: 'Sahih al-Bukhari; translation wording varies.',
  },
  {
    english: 'The most beloved of deeds to Allah are the most consistent, even if little.',
    source: 'Sahih al-Bukhari and Sahih Muslim; translation wording varies.',
  },
]

function InspiringHadithCard({ onExpand }: { onExpand: () => void }) {
  const hadith = HADITHS[new Date().getDay()] ?? HADITHS[0]
  const dayLabel = new Date().toLocaleDateString('en-US', { weekday: 'short' })
  return (
    <div className="rounded-2xl border border-surface-border bg-surface-card p-3 shadow-sm xl:p-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 xl:mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-ghost">
          Today&rsquo;s hadith
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <FaithExpandTrigger label="Expand hadith" onClick={onExpand} />
          <span className="text-[9px] uppercase tracking-wider text-ink-ghost">{dayLabel}</span>
        </div>
      </div>
      <p className="text-[12px] leading-5 text-ink-secondary line-clamp-3 xl:text-[11px] xl:leading-[1.35rem]">
        &ldquo;{hadith.english}&rdquo;
      </p>
      <p className="mt-1.5 text-[10px] font-medium text-ink-ghost xl:mt-1">Source: {hadith.source}</p>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   SIDEBAR CARD WRAPPER
   ═══════════════════════════════════════════════════════════════════════════════ */

function SidebarCard({
  title,
  headerRight,
  children,
  className,
}: {
  title?: string
  headerRight?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-2xl border border-surface-border bg-surface-card p-3 shadow-sm xl:p-2.5', className)}>
      {title ? (
        <div className="mb-2 flex items-start justify-between gap-2 xl:mb-1.5">
          <h3 className="text-[13px] font-semibold leading-tight text-ink-primary xl:text-[12px]">{title}</h3>
          {headerRight ? <div className="shrink-0 pt-0.5">{headerRight}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   PAGE
   ═══════════════════════════════════════════════════════════════════════════════ */

export default function FaithPage() {
  const { getDailyLog, calendarTasks } = useSalahStore()
  const dailyLogs = useSalahStore((s) => s.dailyLogs)
  const score = useWeeklyScore()
  const { nextPrayer, countdownLabel } = usePrayerTimes()
  const [reviewOpen, setReviewOpen] = useState(false)
  const [expandTasks, setExpandTasks] = useState(false)
  const [expandQuran, setExpandQuran] = useState(false)
  const [expandHadith, setExpandHadith] = useState(false)
  const [expandAccountability, setExpandAccountability] = useState(false)

  const weekQuranEntries = useMemo(
    () =>
      getWeekDateStrings().flatMap((date) =>
        (dailyLogs[date]?.quranEntries ?? []).map((e) => ({ ...e, logDate: date })),
      ),
    [dailyLogs],
  )

  const todayHadith = HADITHS[new Date().getDay()] ?? HADITHS[0]

  useFaithShortcuts({
    openFridayReview: () => setReviewOpen(true),
  })

  const fridayReview = useSalahStore((s) => s.weeklyRecords[mondayStr()]?.fridayReview)

  const weekDates = getWeekDateStrings()
  const quranMinutes = weekDates.reduce(
    (total, date) => total + getDailyLog(date).quranEntries.reduce((sum, entry) => sum + entry.minutes, 0),
    0,
  )
  const fitnessCount = weekDates.reduce(
    (total, date) => total + (getDailyLog(date).fitnessEntries?.length ?? 0),
    0,
  )

  const todayStr = toDateKey(new Date())
  const tasksToday = useMemo(() => {
    const list = expandCalendarTasksForDateKeys(calendarTasks, [todayStr])
    return { done: list.filter((t) => t.completed).length, total: list.length }
  }, [calendarTasks, todayStr])

  const weekRange = `${new Date(mondayStr() + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(weekDates.at(-1)! + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`

  return (
    <div
      className={cn(
        'box-border flex w-full min-w-0 max-w-full flex-col',
        'max-xl:h-[calc(100dvh-72px)] sm:max-xl:h-[calc(100dvh-80px)]',
        'max-xl:overflow-y-auto max-xl:overscroll-contain',
        'xl:h-full xl:min-h-0 xl:overflow-hidden',
        'px-4 pb-3 pt-3 sm:px-5 xl:px-4 xl:pb-2 xl:pt-2',
      )}
    >
      <CommandCenterGrid
        stretch
        className="min-h-full xl:h-full xl:min-h-0"
        /* ── LEFT SIDEBAR ── */
        left={
          <>
            <WeeklyRhythmCard
              score={score}
              quranMinutes={quranMinutes}
              weekRange={weekRange}
              tasksDone={tasksToday.done}
              tasksTotal={tasksToday.total}
              fitnessCount={fitnessCount}
            />
            <CompactPrayerHeatMap />
            <MiniTrendChart />
          </>
        }
        /* ── CENTER ── */
        center={
          <>
            <DashboardPanel
              className="shrink-0 !rounded-[22px] !p-4 xl:!rounded-[20px] xl:!p-3 [&>div:first-of-type]:!mb-3 xl:[&>div:first-of-type]:!mb-2"
              title="Prayer check-in"
              action={
                <button
                  type="button"
                  onClick={() => setReviewOpen(true)}
                  className="btn-secondary px-2.5 py-1 text-[11px] xl:px-2 xl:py-1 xl:text-[10px]"
                >
                  {fridayReview ? 'Edit review' : 'Friday review'}
                </button>
              }
            >
              <PrayerButtons />
            </DashboardPanel>

            <DashboardPanel
              stretchContent
              className="flex min-h-0 flex-1 !rounded-[22px] !p-4 xl:!rounded-[20px] xl:!p-3 [&>div:first-of-type]:!mb-3 xl:[&>div:first-of-type]:!mb-2"
              title="Daily tasks"
              action={
                <div className="flex flex-wrap items-center justify-end gap-1">
                  <FaithExpandTrigger label="Expand daily tasks" onClick={() => setExpandTasks(true)} />
                  <Link
                    href="/tasks"
                    className="btn-secondary whitespace-nowrap px-2.5 py-1 text-[11px] xl:px-2 xl:py-1 xl:text-[10px]"
                  >
                    Open Tasks
                  </Link>
                </div>
              }
            >
              <TasksForToday faithDesktopStatic />
            </DashboardPanel>

            <DashboardPanel
              className="min-h-0 shrink-0 !rounded-[22px] !p-4 xl:!rounded-[20px] xl:!p-3 [&>div:first-of-type]:!mb-2 xl:[&>div:first-of-type]:!mb-1.5"
              title="Quran this week"
              action={
                <FaithExpandTrigger label="Expand Quran log" onClick={() => setExpandQuran(true)} />
              }
            >
              <QuranLog entries={weekQuranEntries} />
            </DashboardPanel>
          </>
        }
        /* ── RIGHT SIDEBAR ── */
        right={
          <>
            {nextPrayer && (
              <SidebarCard className="!p-2.5">
                <div className="rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-center xl:rounded-lg xl:py-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-400">
                    {nextPrayer.displayName} in
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-ink-primary xl:text-[1.35rem]">
                    {countdownLabel ?? '--'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-ghost xl:text-[10px]">{nextPrayer.formattedTime}</p>
                </div>
              </SidebarCard>
            )}

            <SidebarCard
              title="Accountability"
              headerRight={
                <FaithExpandTrigger
                  label="Expand accountability"
                  onClick={() => setExpandAccountability(true)}
                />
              }
            >
              <AccountabilityPanel peersLimit={3} dense className="xl:overflow-hidden" />
            </SidebarCard>

            <InspiringHadithCard onExpand={() => setExpandHadith(true)} />
          </>
        }
      />

      <FridayReviewDialog open={reviewOpen} onOpenChange={setReviewOpen} />

      <Dialog open={expandTasks} onOpenChange={setExpandTasks}>
        <DialogContent className="flex max-h-[min(92vh,680px)] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Daily tasks</DialogTitle>
            <DialogDescription>Add and check off tasks for the day you select.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 max-h-[min(70vh,560px)] overflow-y-auto overscroll-contain pr-1">
            <TasksForToday />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={expandQuran} onOpenChange={setExpandQuran}>
        <DialogContent className="flex max-h-[min(92vh,640px)] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Quran this week</DialogTitle>
            <DialogDescription>Everything you logged since the week started.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 max-h-[min(70vh,560px)] overflow-y-auto overscroll-contain pr-1">
            <QuranWeekEntriesList entries={weekQuranEntries} />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={expandHadith} onOpenChange={setExpandHadith}>
        <DialogContent className="flex max-h-[min(92vh,560px)] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Today&rsquo;s hadith</DialogTitle>
            <DialogDescription className="sr-only">Full text and source</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 max-h-[min(70vh,480px)] overflow-y-auto overscroll-contain pr-1">
            <p className="text-[14px] leading-7 text-ink-secondary">
              &ldquo;{todayHadith.english}&rdquo;
            </p>
            <p className="mt-4 text-[12px] font-medium text-ink-ghost">Source: {todayHadith.source}</p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={expandAccountability} onOpenChange={setExpandAccountability}>
        <DialogContent className="flex max-h-[min(92vh,640px)] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Accountability</DialogTitle>
            <DialogDescription>Private weekly rhythm with those you chose to pair with.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 max-h-[min(70vh,560px)] overflow-y-auto overscroll-contain pr-1">
            <AccountabilityPanel />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════════
   DIALOGS
   ═══════════════════════════════════════════════════════════════════════════════ */

function FridayReviewDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { getWeeklyRecord, setFridayReview } = useSalahStore()
  const record = getWeeklyRecord()
  const [wins, setWins] = useState('')
  const [drifted, setDrifted] = useState('')
  const [intention, setIntention] = useState('')

  useEffect(() => {
    if (!open) return
    setWins(record.fridayReview?.wins ?? record.wins.join('\n'))
    setDrifted(record.fridayReview?.drifted ?? '')
    setIntention(record.fridayReview?.intention ?? record.intention ?? '')
  }, [open, record.fridayReview, record.intention, record.wins])

  function handleSave() {
    if (!wins.trim() && !drifted.trim() && !intention.trim()) return
    setFridayReview({ wins: wins.trim(), drifted: drifted.trim(), intention: intention.trim() })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Friday review</DialogTitle>
          <DialogDescription>
            Capture what felt steady, what drifted, and the intention you want to carry forward.
          </DialogDescription>
          {record.fridayReview?.completedAt && (
            <p className="mt-2 text-[11px] text-ink-ghost">
              Last saved{' '}
              {new Date(record.fridayReview.completedAt).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </p>
          )}
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-ink-ghost">Steady moments</label>
            <textarea
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="What helped you stay anchored this week?"
              className="input-base min-h-[96px] resize-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-ink-ghost">
              Where the week drifted
            </label>
            <textarea
              value={drifted}
              onChange={(e) => setDrifted(e.target.value)}
              placeholder="Where did your rhythm need more support?"
              className="input-base min-h-[96px] resize-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-ink-ghost">
              Next intention
            </label>
            <textarea
              value={intention}
              onChange={(e) => setIntention(e.target.value)}
              placeholder="What will you protect next week?"
              className="input-base min-h-[80px] resize-none"
            />
          </div>
        </div>
        <DialogFooter>
          <button onClick={() => onOpenChange(false)} className="btn-secondary">
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="btn-primary"
            disabled={!wins.trim() && !drifted.trim() && !intention.trim()}
          >
            Save review
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
