import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildAiReadinessContext, FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN } from '@/features/ai-readiness/context'
import { createDefaultDataState } from '@/store'

describe('AI readiness context', () => {
  it('includes allowlisted derived inputs and excludes raw private fields', () => {
    const state = createDefaultDataState()
    state.settings = {
      ...state.settings,
      location: {
        lat: 42.331427,
        lng: -83.045754,
        city: 'SECRET_LOCATION_CITY',
      },
      notificationsEnabled: true,
      notificationOffset: 12,
    }
    state.dailyLogs = {
      '2026-06-22': {
        date: '2026-06-22',
        prayers: { fajr: true, dhuhr: true, asr: false, maghrib: false, isha: false },
        quranEntries: [{ id: 'quran-1', text: 'SECRET_QURAN_TEXT', minutes: 18, date: '2026-06-22' }],
        fitnessEntries: [
          {
            id: 'fitness-1',
            type: 'Gym',
            note: 'SECRET_FITNESS_NOTE',
            exercises: [{ id: 'exercise-1', name: 'SECRET_EXERCISE_NAME', muscleGroup: 'Back', sets: [] }],
            duration: 45,
            date: '2026-06-22',
          },
        ],
        familyEntries: [{ id: 'family-1', text: 'SECRET_FAMILY_NOTE', date: '2026-06-22' }],
        careerChecked: false,
        reflection: 'SECRET_REFLECTION',
        dayRating: 4,
      },
    }
    state.weeklyRecords = {
      '2026-06-22': {
        weekStart: '2026-06-22',
        score: 0,
        goals: [
          { id: 'goal-1', text: 'SECRET_GOAL_TEXT', pillar: 'career', completed: true },
          { id: 'goal-2', text: 'ANOTHER_SECRET_GOAL_TEXT', pillar: 'career', completed: false },
        ],
        wins: ['SECRET_WIN_TEXT'],
        intention: 'SECRET_INTENTION_TEXT',
        aiPlanUsed: false,
        fridayReview: {
          wins: 'SECRET_FRIDAY_WINS',
          drifted: 'SECRET_FRIDAY_DRIFTED',
          intention: 'SECRET_FRIDAY_INTENTION',
          completedAt: '2026-06-26T18:00:00.000Z',
        },
      },
    }
    state.calendarTasks = [
      {
        id: 'task-1',
        title: 'SECRET_TASK_TITLE',
        date: '2026-06-22',
        startTime: '09:00',
        duration: 30,
        pillar: 'career',
        completed: true,
        note: 'SECRET_TASK_NOTE',
      },
    ]
    state.taskMonthNotes = { '2026-06': 'SECRET_MONTH_NOTE' }
    state.foodLog = [
      {
        id: 'food-1',
        description: 'SECRET_FOOD_TRANSCRIPT',
        meal: 'lunch',
        calories: 520,
        protein: 38,
        carbs: 44,
        fats: 18,
        time: '12:30',
        date: '2026-06-22',
      },
    ]

    const context = buildAiReadinessContext(state, '2026-06-22')

    expect(context.privacyMode).toBe('derived-allowlist')
    expect(context.weeklyScore).toEqual({
      total: 66,
      pillars: { faith: 40, family: 100, career: 50, fitness: 100 },
    })
    expect(context.prayers).toMatchObject({ loggedDays: 1, completed: 2, opportunities: 5, completionRate: 40 })
    expect(context.quran).toEqual({ sessions: 1, minutes: 18 })
    expect(context.family).toEqual({ touchpointCount: 1, daysWithTouchpoints: 1 })
    expect(context.career).toEqual({ total: 2, completed: 1, completionRate: 50 })
    expect(context.fitness).toEqual({ sessions: 1, minutes: 45, daysActive: 1 })
    expect(context.nutrition).toEqual({ entries: 1, calories: 520, protein: 38, carbs: 44, fats: 18 })
    expect(context.tasks.byPillar.career).toEqual({ total: 1, completed: 1, completionRate: 100 })

    const serialized = JSON.stringify(context)
    for (const privateValue of [
      'SECRET_REFLECTION',
      'SECRET_QURAN_TEXT',
      'SECRET_FITNESS_NOTE',
      'SECRET_EXERCISE_NAME',
      'SECRET_FAMILY_NOTE',
      'SECRET_GOAL_TEXT',
      'ANOTHER_SECRET_GOAL_TEXT',
      'SECRET_WIN_TEXT',
      'SECRET_INTENTION_TEXT',
      'SECRET_FRIDAY_WINS',
      'SECRET_FRIDAY_DRIFTED',
      'SECRET_FRIDAY_INTENTION',
      'SECRET_TASK_TITLE',
      'SECRET_TASK_NOTE',
      'SECRET_MONTH_NOTE',
      'SECRET_FOOD_TRANSCRIPT',
      'SECRET_LOCATION_CITY',
      '42.331427',
      '-83.045754',
    ]) {
      expect(serialized).not.toContain(privateValue)
    }

    for (const privateKey of [
      '"dailyLogs"',
      '"weeklyRecords"',
      '"calendarTasks"',
      '"taskMonthNotes"',
      '"foodLog"',
      '"personalRecords"',
      '"savingsGoals"',
      '"location"',
      '"text"',
      '"note"',
      '"description"',
      '"reflection"',
      '"wins"',
      '"intention"',
      '"fridayReview"',
    ]) {
      expect(serialized).not.toContain(privateKey)
    }
  })

  it('documents private inputs as future opt-in only', () => {
    expect(FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN).toContain('raw daily reflections')
    expect(FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN).toContain('family note text')
    expect(FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN).toContain('food transcripts or typed descriptions')
    expect(FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN).toContain('precise or human-readable location')
    expect(FUTURE_AI_PRIVATE_INPUTS_REQUIRE_OPT_IN.join(' ')).toContain('private logs')
  })

  it('is marked server-only and avoids client store imports', () => {
    const source = readFileSync(path.resolve(process.cwd(), 'lib/ai/context.ts'), 'utf8')
    const scoreCoreSource = readFileSync(path.resolve(process.cwd(), 'lib/score-core.ts'), 'utf8')

    expect(source).toContain("import 'server-only'")
    expect(source).toContain("from '@/shared/scoring/score-core'")
    expect(source).not.toContain("from '@/shared/scoring/score'")
    expect(source).not.toContain("from '@/store'")
    expect(scoreCoreSource).not.toContain("from '@/shared/scoring/score'")
    expect(scoreCoreSource).not.toContain("from '@/store'")
    expect(scoreCoreSource).not.toContain("startOfWeekKey")
  })
})
