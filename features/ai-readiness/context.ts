import 'server-only'

import { calculateWeeklyScoreForWeek, getWeekDateStrings } from '@/shared/scoring/score-core'
import type { DailyLog, PillarKey, PillarScores, SalahDataState } from '@/shared/types'

type CompletionSummary = {
  total: number
  completed: number
  completionRate: number
}

type PillarSummary = Record<PillarKey, CompletionSummary>

export type AiReadinessContext = {
  schemaVersion: 1
  weekStart: string
  privacyMode: 'derived-allowlist'
  weeklyScore: {
    total: number
    pillars: PillarScores
  }
  prayers: {
    loggedDays: number
    completed: number
    opportunities: number
    completionRate: number
    byPrayer: Record<keyof DailyLog['prayers'], number>
  }
  quran: {
    sessions: number
    minutes: number
  }
  family: {
    touchpointCount: number
    daysWithTouchpoints: number
  }
  career: CompletionSummary
  fitness: {
    sessions: number
    minutes: number
    daysActive: number
  }
  nutrition: {
    entries: number
    calories: number
    protein: number
    carbs: number
    fats: number
  }
  tasks: {
    total: number
    completed: number
    byPillar: PillarSummary
  }
  preferences: {
    madhab: SalahDataState['settings']['madhab']
    calcMethod: SalahDataState['settings']['calcMethod']
    notificationsEnabled: boolean
    notificationOffset: number
  }
}

export const FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN = [
  'raw daily reflections',
  'family note text',
  'food transcripts or typed descriptions',
  'precise or human-readable location',
  'private logs, notes, wins, intentions, reviews, and task details',
] as const

const EMPTY_PILLAR_SUMMARY: PillarSummary = {
  faith: { total: 0, completed: 0, completionRate: 0 },
  family: { total: 0, completed: 0, completionRate: 0 },
  career: { total: 0, completed: 0, completionRate: 0 },
  fitness: { total: 0, completed: 0, completionRate: 0 },
}

function completionRate(completed: number, total: number): number {
  return total > 0 ? Math.round((completed / total) * 100) : 0
}

function completionSummary(completed: number, total: number): CompletionSummary {
  return {
    total,
    completed,
    completionRate: completionRate(completed, total),
  }
}

function makePillarSummary(): PillarSummary {
  return {
    faith: { ...EMPTY_PILLAR_SUMMARY.faith },
    family: { ...EMPTY_PILLAR_SUMMARY.family },
    career: { ...EMPTY_PILLAR_SUMMARY.career },
    fitness: { ...EMPTY_PILLAR_SUMMARY.fitness },
  }
}

/**
 * AI readiness context is intentionally derived-only.
 *
 * Future AI features must require explicit user opt-in before using raw
 * reflections, family notes, food transcripts/descriptions, precise location,
 * or private logs such as task notes, wins, intentions, and Friday reviews.
 */
export function buildAiReadinessContext(
  state: Pick<SalahDataState, 'dailyLogs' | 'weeklyRecords' | 'calendarTasks' | 'foodLog' | 'settings'>,
  weekStart: string,
): AiReadinessContext {
  const weekDates = new Set(getWeekDateStrings(weekStart))
  const weekLogs = [...weekDates].map((date) => state.dailyLogs[date]).filter(Boolean)
  const weeklyRecord = state.weeklyRecords[weekStart]
  const weeklyScore = calculateWeeklyScoreForWeek(state, weekStart)

  const byPrayer = weekLogs.reduce<Record<keyof DailyLog['prayers'], number>>(
    (acc, log) => {
      for (const prayer of Object.keys(log.prayers) as Array<keyof DailyLog['prayers']>) {
        if (log.prayers[prayer]) acc[prayer] += 1
      }
      return acc
    },
    { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  )
  const completedPrayers = Object.values(byPrayer).reduce((sum, count) => sum + count, 0)
  const prayerOpportunities = weekLogs.length * 5

  const quran = weekLogs.reduce(
    (acc, log) => ({
      sessions: acc.sessions + log.quranEntries.length,
      minutes: acc.minutes + log.quranEntries.reduce((sum, entry) => sum + entry.minutes, 0),
    }),
    { sessions: 0, minutes: 0 },
  )

  const familyTouchpointCount = weekLogs.reduce((sum, log) => sum + log.familyEntries.length, 0)
  const fitness = weekLogs.reduce(
    (acc, log) => ({
      sessions: acc.sessions + log.fitnessEntries.length,
      minutes: acc.minutes + log.fitnessEntries.reduce((sum, entry) => sum + (entry.duration ?? 0), 0),
      daysActive: acc.daysActive + (log.fitnessEntries.length > 0 ? 1 : 0),
    }),
    { sessions: 0, minutes: 0, daysActive: 0 },
  )

  const goals = weeklyRecord?.goals ?? []
  const completedGoals = goals.filter((goal) => goal.completed).length

  const nutrition = state.foodLog.reduce(
    (acc, entry) => {
      if (!weekDates.has(entry.date)) return acc
      return {
        entries: acc.entries + 1,
        calories: acc.calories + (entry.calories ?? 0),
        protein: acc.protein + (entry.protein ?? 0),
        carbs: acc.carbs + (entry.carbs ?? 0),
        fats: acc.fats + (entry.fats ?? 0),
      }
    },
    { entries: 0, calories: 0, protein: 0, carbs: 0, fats: 0 },
  )

  const byPillar = makePillarSummary()
  let taskTotal = 0
  let completedTasks = 0
  for (const task of state.calendarTasks) {
    if (!weekDates.has(task.date)) continue
    taskTotal += 1
    byPillar[task.pillar].total += 1
    if (task.completed) {
      completedTasks += 1
      byPillar[task.pillar].completed += 1
    }
  }
  for (const pillar of Object.keys(byPillar) as PillarKey[]) {
    byPillar[pillar].completionRate = completionRate(byPillar[pillar].completed, byPillar[pillar].total)
  }

  return {
    schemaVersion: 1,
    weekStart,
    privacyMode: 'derived-allowlist',
    weeklyScore,
    prayers: {
      loggedDays: weekLogs.length,
      completed: completedPrayers,
      opportunities: prayerOpportunities,
      completionRate: completionRate(completedPrayers, prayerOpportunities),
      byPrayer,
    },
    quran,
    family: {
      touchpointCount: familyTouchpointCount,
      daysWithTouchpoints: weekLogs.filter((log) => log.familyEntries.length > 0).length,
    },
    career: completionSummary(completedGoals, goals.length),
    fitness,
    nutrition,
    tasks: {
      total: taskTotal,
      completed: completedTasks,
      byPillar,
    },
    preferences: {
      madhab: state.settings.madhab,
      calcMethod: state.settings.calcMethod,
      notificationsEnabled: state.settings.notificationsEnabled,
      notificationOffset: state.settings.notificationOffset,
    },
  }
}
