import type { ExperimentDefinition, LabId } from '../labs/registry'
import type { LearningSession, Progress, QuizAttempt } from '../supabase/types'

const day = 86_400_000

export function localDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
}

export function learningSummary(
  progress: Progress[],
  sessions: LearningSession[],
  quizzes: QuizAttempt[],
  published: readonly ExperimentDefinition[],
  now = new Date(),
) {
  const completed = progress.filter((record) => record.completed_at)
  const completedKeys = new Set(
    completed.map((record) => `${record.lab_id}/${record.experiment_id}`),
  )
  const totalSeconds = sessions.reduce((sum, record) => sum + record.duration_seconds, 0)
  const days = new Set(sessions.map((record) => localDay(new Date(record.started_at))))
  let current = localDay(now)
  if (!days.has(current)) current -= day
  let streak = 0
  while (days.has(current)) {
    streak++
    current -= day
  }

  function completion(labId?: LabId) {
    const entries = published.filter(
      (entry) => entry.scored !== false && (!labId || entry.labId === labId),
    )
    const count = entries.filter((entry) => completedKeys.has(`${entry.labId}/${entry.id}`)).length
    return {
      count,
      total: entries.length,
      percent: entries.length ? Math.round((count * 100) / entries.length) : null,
    }
  }

  const { questions, correct } = quizzes.reduce(
    (total, record) => ({
      questions: total.questions + record.total_questions,
      correct: total.correct + record.correct_answers,
    }),
    { questions: 0, correct: 0 },
  )

  return {
    completed: completed.length,
    inProgress: progress.length - completed.length,
    totalSeconds,
    streak,
    quizCount: quizzes.length,
    accuracy: questions ? Math.round((correct * 100) / questions) : null,
    completion,
  }
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  if (!minutes) return seconds ? `${seconds} s` : '0 min'
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}
