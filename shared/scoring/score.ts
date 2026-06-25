export {
  buildWeeklyScoreSnapshotFromState,
  calculateWeeklyScore,
} from '@/shared/scoring/score-core'
import {
  calculateWeeklyScoreForWeek as calculateWeeklyScoreForWeekCore,
  getWeekDateStrings as getWeekDateStringsCore,
  previousWeekStart as previousWeekStartCore,
} from '@/shared/scoring/score-core'
import { startOfWeekKey } from '@/shared/date'
import type { SalahDataState, WeeklyScore } from '@/shared/types'

export function getWeekDateStrings(monday = startOfWeekKey()): string[] {
  return getWeekDateStringsCore(monday)
}

export function previousWeekStart(weekStart = startOfWeekKey()): string {
  return previousWeekStartCore(weekStart)
}

export function calculateWeeklyScoreForWeek(
  state: Pick<SalahDataState, 'dailyLogs' | 'weeklyRecords'>,
  weekStart = startOfWeekKey(),
): WeeklyScore {
  return calculateWeeklyScoreForWeekCore(state, weekStart)
}

// ── Score helpers ─────────────────────────────────────────────────────────────

export function scoreLabel(score: number): string {
  if (score === 0)  return 'Set intentions for this week'
  if (score < 41)   return 'Every action counts — keep going'
  if (score < 71)   return 'Building good momentum'
  if (score < 91)   return 'Strong week — keep going'
  return 'Excellent week — keep it up'
}

// SVG ring fill: returns strokeDashoffset for a given score + radius
export function ringOffset(score: number, radius = 36): number {
  const circumference = 2 * Math.PI * radius
  return circumference * (1 - score / 100)
}

export function ringCircumference(radius = 36): number {
  return 2 * Math.PI * radius
}

// Tailwind color class for a score value
export function scoreColorClass(score: number): string {
  if (score >= 91) return 'text-brand-400'
  if (score >= 71) return 'text-faith'
  if (score >= 41) return 'text-brand-300'
  return 'text-ink-ghost'
}

// Stroke color hex for SVG ring
export function scoreStrokeColor(score: number): string {
  if (score >= 91) return '#B8904A'
  if (score >= 71) return '#7A9481'
  if (score >= 41) return '#D4A574'
  return '#9CA0A8'
}
