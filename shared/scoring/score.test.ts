import { describe, expect, it } from 'vitest'
import { buildWeeklyScoreSnapshotFromState } from '@/shared/scoring/score'
import { createDefaultDataState } from '@/store'
import type { DailyLog, WeeklyRecord } from '@/shared/types'

function dailyLog(date: string, patch: Partial<DailyLog> = {}): DailyLog {
  return {
    date,
    prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
    quranEntries: [],
    fitnessEntries: [],
    familyEntries: [],
    careerChecked: false,
    reflection: '',
    dayRating: 0,
    ...patch,
  }
}

function weeklyRecord(weekStart: string, patch: Partial<WeeklyRecord> = {}): WeeklyRecord {
  return {
    weekStart,
    score: 0,
    goals: [],
    wins: [],
    intention: '',
    aiPlanUsed: false,
    ...patch,
  }
}

describe('weekly score snapshots', () => {
  it('uses 40/25/20/15 pillar weights and previous week trend delta', () => {
    const state = createDefaultDataState()
    state.dailyLogs = {
      '2026-06-15': dailyLog('2026-06-15', {
        prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      }),
      '2026-06-22': dailyLog('2026-06-22', {
        prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
        familyEntries: [{ id: 'family-1', text: 'Called parents', date: '2026-06-22' }],
      }),
      '2026-06-23': dailyLog('2026-06-23', {
        prayers: { fajr: true, dhuhr: true, asr: true, maghrib: false, isha: false },
        fitnessEntries: [{ id: 'fitness-1', type: 'Gym', note: 'Push day', exercises: [], date: '2026-06-23' }],
      }),
    }
    state.weeklyRecords = {
      '2026-06-15': weeklyRecord('2026-06-15', {
        goals: [{ id: 'prev-goal', text: 'Ship work', pillar: 'career', completed: true }],
      }),
      '2026-06-22': weeklyRecord('2026-06-22', {
        goals: [
          { id: 'goal-1', text: 'Prepare report', pillar: 'career', completed: true },
          { id: 'goal-2', text: 'Review plan', pillar: 'career', completed: false },
        ],
      }),
    }

    const snapshot = buildWeeklyScoreSnapshotFromState(
      state,
      'user-1',
      '2026-06-22',
      '2026-06-25T12:00:00.000Z',
    )

    expect(snapshot.total_score).toBe(82)
    expect(snapshot.updated_at).toBe('2026-06-25T12:00:00.000Z')
    expect(snapshot.trend_delta).toBe(22)
    expect(snapshot.pillar_scores).toEqual({
      faith: 80,
      family: 100,
      career: 50,
      fitness: 100,
    })
  })
})
