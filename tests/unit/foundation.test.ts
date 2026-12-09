import { describe, expect, it } from 'vitest'
import { safeReturnTo } from '../../src/auth/messages'
import { createActivityClock } from '../../src/learning/activity'
import { formatDuration, learningSummary } from '../../src/learning/summary'
import { publicConfig } from '../../src/supabase/config'
import type { ExperimentDefinition } from '../../src/labs/registry'
import type { LearningSession, Progress, QuizAttempt } from '../../src/supabase/types'

describe('public configuration', () => {
  it('accepts a public HTTPS origin and rejects private keys and non-HTTPS deployments', () => {
    expect(publicConfig('https://example.supabase.co', 'sb_publishable_example')?.url).toBe(
      'https://example.supabase.co',
    )
    expect(publicConfig('https://example.supabase.co', 'sb_secret_example')).toBeNull()
    expect(publicConfig('http://example.supabase.co', 'sb_publishable_example')).toBeNull()
    expect(publicConfig('https://example.supabase.co/x', 'sb_publishable_example')).toBeNull()
    expect(publicConfig(undefined, undefined)).toBeNull()
  })
  it('allows account route returns without accepting external redirects', () => {
    expect(safeReturnTo('/saved-experiments?view=all')).toBe('/saved-experiments?view=all')
    for (const input of [
      '//other.example',
      'https://other.example',
      '/\\other.example',
      '/nothing',
    ]) {
      expect(safeReturnTo(input)).toBe('/dashboard')
    }
  })
})

describe('learning metrics', () => {
  it('reports real zero values before any experiments exist', () => {
    const result = learningSummary([], [], [], [])
    expect(result.completion()).toEqual({ count: 0, total: 0, percent: null })
    expect([
      result.completed,
      result.inProgress,
      result.totalSeconds,
      result.streak,
      result.quizCount,
      result.accuracy,
    ]).toEqual([0, 0, 0, 0, 0, null])
  })

  it('counts published completion, weighted quiz accuracy, active time, and local-day streak', () => {
    const first = new Date(2026, 11, 7, 9).toISOString()
    const second = new Date(2026, 11, 8, 9).toISOString()
    const owned = { user_id: 'test', created_at: first, lab_id: 'algorithms' }
    const progress: Progress[] = [
      {
        ...owned,
        experiment_id: 'first',
        started_at: first,
        last_accessed_at: first,
        completed_at: first,
      },
      {
        ...owned,
        experiment_id: 'second',
        started_at: first,
        last_accessed_at: first,
        completed_at: null,
      },
    ]
    const sessions: LearningSession[] = [first, second, second].map((started_at, index) => ({
      ...owned,
      id: String(index),
      experiment_id: 'first',
      started_at,
      duration_seconds: 90,
    }))
    const quizzes: QuizAttempt[] = [
      {
        ...owned,
        id: '1',
        quiz_id: 'one',
        correct_answers: 1,
        total_questions: 2,
        attempted_at: first,
      },
      {
        ...owned,
        id: '2',
        quiz_id: 'two',
        correct_answers: 7,
        total_questions: 8,
        attempted_at: second,
      },
    ]
    const entries: ExperimentDefinition[] = ['first', 'second'].map((id) => ({
      id,
      labId: 'algorithms',
      title: id,
      configurationVersion: 1,
      validateConfiguration: () => true,
      objectives: [],
    }))
    const result = learningSummary(progress, sessions, quizzes, entries, new Date(2026, 11, 9))
    expect(result.completion('algorithms')).toEqual({ count: 1, total: 2, percent: 50 })
    expect(result.completion('programming').percent).toBeNull()
    expect([result.completed, result.inProgress, result.streak, result.accuracy]).toEqual([
      1, 1, 2, 80,
    ])
    expect(formatDuration(result.totalSeconds)).toBe('4 min')
  })

  it('excludes idle and hidden time and preserves fractional seconds across flushes', () => {
    let time = 0
    const clock = createActivityClock(() => time)
    time = 10_000
    expect(clock.takeSeconds()).toBe(0)
    clock.interact()
    time = 15_500
    expect(clock.takeSeconds()).toBe(5)
    time = 16_000
    clock.setVisible(false)
    time = 116_000
    clock.setVisible(true)
    expect(clock.takeSeconds()).toBe(1)
    clock.interact()
    time = 316_000
    expect(clock.takeSeconds()).toBe(60)
    expect(clock.takeSeconds()).toBe(0)
  })
})
