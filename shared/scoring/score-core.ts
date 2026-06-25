import { parseDateKey, toDateKey } from '@/shared/date'
import type { DailyLog, PillarScores, SalahDataState, WeeklyRecord, WeeklyScore, WeeklyScoreSnapshot } from '@/shared/types'

// Weights must sum to 100.
const WEIGHTS = { faith: 40, family: 25, career: 20, fitness: 15 } as const

export function getWeekDateStrings(monday: string): string[] {
  const result: string[] = []
  const base = parseDateKey(monday)
  for (let i = 0; i < 7; i++) {
    const d = new Date(base)
    d.setDate(base.getDate() + i)
    result.push(toDateKey(d))
  }
  return result
}

export function previousWeekStart(weekStart: string): string {
  const base = parseDateKey(weekStart)
  base.setDate(base.getDate() - 7)
  return toDateKey(base)
}

function faithScore(logs: DailyLog[]): number {
  if (!logs.length) return 0
  const total = logs.reduce(
    (sum, log) => sum + Object.values(log.prayers).filter(Boolean).length,
    0,
  )
  return Math.round((total / (logs.length * 5)) * 100)
}

function familyScore(logs: DailyLog[]): number {
  return logs.some((log) => log.familyEntries.length > 0) ? 100 : 0
}

function careerScore(record: WeeklyRecord): number {
  if (!record.goals.length) return 0
  const done = record.goals.filter((goal) => goal.completed).length
  return Math.round((done / record.goals.length) * 100)
}

function fitnessScore(logs: DailyLog[]): number {
  return logs.some((log) => log.fitnessEntries.length > 0) ? 100 : 0
}

export function calculateWeeklyScore(
  logs: DailyLog[],
  record: WeeklyRecord,
): WeeklyScore {
  const pillars: PillarScores = {
    faith: faithScore(logs),
    family: familyScore(logs),
    career: careerScore(record),
    fitness: fitnessScore(logs),
  }

  const total = Math.round(
    (pillars.faith * WEIGHTS.faith / 100) +
    (pillars.family * WEIGHTS.family / 100) +
    (pillars.career * WEIGHTS.career / 100) +
    (pillars.fitness * WEIGHTS.fitness / 100),
  )

  return { total, pillars }
}

export function calculateWeeklyScoreForWeek(
  state: Pick<SalahDataState, 'dailyLogs' | 'weeklyRecords'>,
  weekStart: string,
): WeeklyScore {
  const dates = getWeekDateStrings(weekStart)
  const logs = dates.map((date) => state.dailyLogs[date]).filter(Boolean)
  const record = state.weeklyRecords[weekStart] ?? {
    weekStart,
    score: 0,
    goals: [],
    wins: [],
    intention: '',
    aiPlanUsed: false,
  }

  return calculateWeeklyScore(logs, record)
}

export function buildWeeklyScoreSnapshotFromState(
  state: Pick<SalahDataState, 'dailyLogs' | 'weeklyRecords'>,
  userId: string,
  weekStart: string,
  updatedAt: string,
): WeeklyScoreSnapshot {
  const current = calculateWeeklyScoreForWeek(state, weekStart)
  const previous = calculateWeeklyScoreForWeek(state, previousWeekStart(weekStart))

  return {
    user_id: userId,
    week_start: weekStart,
    total_score: current.total,
    trend_delta: current.total - previous.total,
    pillar_scores: current.pillars,
    updated_at: updatedAt,
  }
}
