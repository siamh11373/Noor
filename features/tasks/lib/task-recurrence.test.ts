import { beforeEach, describe, expect, it } from 'vitest'
import {
  expandCalendarTasksForDateKeys,
  virtualCalendarTaskId,
} from '@/features/tasks/lib/task-recurrence'
import { useSalahStore } from '@/store'
import type { CalendarTask } from '@/shared/types'

function dailyTask(patch: Partial<CalendarTask> = {}): CalendarTask {
  return {
    id: 'task-1',
    title: 'Read Quran',
    date: '2026-06-01',
    startTime: '08:00',
    duration: 30,
    pillar: 'faith',
    completed: false,
    recurrence: {
      preset: 'daily',
      interval: 1,
      frequencyUnit: 'day',
      byWeekday: [],
      end: 'never',
    },
    ...patch,
  }
}

describe('calendar task recurrence completion', () => {
  beforeEach(() => {
    useSalahStore.setState({ calendarTasks: [] })
  })

  it('expands occurrences with date-specific completion state', () => {
    const expanded = expandCalendarTasksForDateKeys(
      [
        dailyTask({
          completed: true,
          occurrenceCompletions: {
            '2026-06-02': false,
            '2026-06-03': true,
          },
        }),
      ],
      ['2026-06-01', '2026-06-02', '2026-06-03'],
    )

    expect(expanded.map(task => [task.date, task.completed])).toEqual([
      ['2026-06-01', true],
      ['2026-06-02', false],
      ['2026-06-03', true],
    ])
  })

  it('toggles a virtual recurring occurrence without changing the series master', () => {
    useSalahStore.setState({ calendarTasks: [dailyTask()] })

    useSalahStore.getState().toggleCalendarTask(virtualCalendarTaskId('task-1', '2026-06-02'))

    const [master] = useSalahStore.getState().calendarTasks
    expect(master?.completed).toBe(false)
    expect(master?.occurrenceCompletions).toEqual({ '2026-06-02': true })
  })

  it('toggles the anchor occurrence of a recurring task without changing the series master', () => {
    useSalahStore.setState({ calendarTasks: [dailyTask()] })

    useSalahStore.getState().toggleCalendarTask('task-1')

    const [master] = useSalahStore.getState().calendarTasks
    expect(master?.completed).toBe(false)
    expect(master?.occurrenceCompletions).toEqual({ '2026-06-01': true })
  })
})
