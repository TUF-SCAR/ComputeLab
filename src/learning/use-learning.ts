import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/context'
import { createActivityClock } from './activity'
import { localDrafts, queueLearningEvent, syncLearningEvents } from './local'
import { readExperimentProgress } from './records'
import type { LearningEvent } from './records'
import type { LabId } from '../labs/registry'

type Completion = { startedAt: string; lastAt: string; completedAt: string | null }
type Status = '' | 'pending' | 'saved' | 'error'
const checkpointMs = 15_000

export function useExperimentLearning(experimentId: string, labId: LabId = 'algorithms') {
  const { client, session } = useAuth()
  const owner = session?.user.id
  const [done, setDone] = useState(false)
  const [status, setStatus] = useState<Status>('')
  const runtime = useRef<{
    interact: () => void
    answer: (correct: boolean) => void
    retry: () => void
  } | null>(null)

  useEffect(() => {
    const storageKey = `progress:${owner ?? 'guest'}:${labId}:${experimentId}`
    const identity = { lab_id: labId, experiment_id: experimentId }
    const clock = createActivityClock()
    const controller = new AbortController()
    let active = true
    let progress: Completion | undefined
    let dirty = false
    let segmentStarted: string | undefined
    let timer: number | undefined
    let syncInFlight = false
    let moreWork = false
    let remoteChecked = false
    let writes = Promise.resolve()

    clock.setVisible(!document.hidden)
    void localDrafts
      .read(storageKey)
      .then((draft) => {
        const prior = draft?.configuration
        if (!active || !prior || typeof prior !== 'object' || Array.isArray(prior)) return
        if (typeof prior.startedAt !== 'string' || typeof prior.lastAt !== 'string') return
        const completedAt = typeof prior.completedAt === 'string' ? prior.completedAt : null
        remember({ startedAt: prior.startedAt, lastAt: prior.lastAt, completedAt })
      })
      .catch(() => {
        if (active) setStatus('error')
      })

    function remember(previous: Completion) {
      if (!progress) progress = { ...previous }
      else {
        if (Date.parse(previous.startedAt) < Date.parse(progress.startedAt))
          progress.startedAt = previous.startedAt
        if (Date.parse(previous.lastAt) > Date.parse(progress.lastAt))
          progress.lastAt = previous.lastAt
        if (
          previous.completedAt &&
          (!progress.completedAt ||
            Date.parse(previous.completedAt) < Date.parse(progress.completedAt))
        )
          progress.completedAt = previous.completedAt
      }
      if (progress.completedAt) setDone(true)
    }

    function readRemote() {
      if (!client || !owner || !navigator.onLine || remoteChecked) return
      remoteChecked = true
      void readExperimentProgress(client, owner, labId, experimentId, controller.signal)
        .then((row) => {
          if (active && row)
            remember({
              startedAt: row.started_at,
              lastAt: row.last_accessed_at,
              completedAt: row.completed_at,
            })
        })
        .catch(() => {
          remoteChecked = false
        })
    }

    function sync() {
      if (!active || !client || !owner || !navigator.onLine) return
      if (syncInFlight) {
        moreWork = true
        return
      }
      syncInFlight = true
      void syncLearningEvents(client, owner, controller.signal)
        .then(({ failed, more }) => {
          if (!active) return
          setStatus(failed.length ? 'pending' : 'saved')
          if (!failed.length && more) moreWork = true
        })
        .catch(() => {
          if (active) setStatus('pending')
        })
        .finally(() => {
          syncInFlight = false
          if (moreWork) {
            moreWork = false
            sync()
          }
        })
    }

    function flush(attempt?: LearningEvent) {
      window.clearTimeout(timer)
      timer = undefined
      const snapshot = dirty && progress ? { ...progress } : undefined
      const events: LearningEvent[] = []
      if (snapshot) {
        events.push({
          kind: 'progress',
          data: {
            ...identity,
            started_at: snapshot.startedAt,
            last_accessed_at: snapshot.lastAt,
            completed_at: snapshot.completedAt,
          },
        })
      }
      const seconds = clock.takeSeconds()
      if (seconds && segmentStarted) {
        events.push({
          kind: 'session',
          data: {
            ...identity,
            id: crypto.randomUUID(),
            duration_seconds: seconds,
            started_at: segmentStarted,
          },
        })
        segmentStarted = new Date().toISOString()
      }
      if (attempt) events.push(attempt)
      dirty = false
      if (!events.length) return
      if (active && owner) setStatus('pending')
      writes = writes
        .then(async () => {
          if (owner) for (const event of events) await queueLearningEvent(owner, event)
          if (snapshot)
            await localDrafts.save(storageKey, {
              version: 1,
              configuration: snapshot,
              updatedAt: Date.now(),
            })
          if (active) sync()
        })
        .catch(() => {
          if (active) setStatus('error')
        })
    }

    function interact() {
      const now = new Date().toISOString()
      const first = !progress
      progress ??= { startedAt: now, lastAt: now, completedAt: null }
      if (Date.parse(now) > Date.parse(progress.lastAt)) progress.lastAt = now
      segmentStarted ??= now
      dirty = true
      clock.interact()
      if (first) flush()
      timer ??= window.setTimeout(() => flush(), checkpointMs)
    }

    function answer(correct: boolean) {
      interact()
      const now = new Date().toISOString()
      if (progress && correct) {
        progress.completedAt ??= progress.lastAt
        dirty = true
        setDone(true)
      }
      flush({
        kind: 'quiz',
        data: {
          id: crypto.randomUUID(),
          lab_id: labId,
          quiz_id: `${experimentId}-checkpoint`,
          total_questions: 1,
          correct_answers: correct ? 1 : 0,
          attempted_at: now,
        },
      })
    }

    function visible() {
      clock.setVisible(!document.hidden)
      if (document.hidden) {
        flush()
        segmentStarted = undefined
      } else sync()
    }

    const pageHide = () => {
      clock.setVisible(false)
      flush()
      segmentStarted = undefined
    }
    const reconnect = () => {
      readRemote()
      sync()
    }
    runtime.current = { interact, answer, retry: sync }
    window.addEventListener('online', reconnect)
    window.addEventListener('pagehide', pageHide)
    document.addEventListener('visibilitychange', visible)
    reconnect()

    return () => {
      active = false
      runtime.current = null
      controller.abort()
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('online', reconnect)
      window.removeEventListener('pagehide', pageHide)
      pageHide()
    }
  }, [client, owner, experimentId, labId])

  return {
    done,
    status,
    interact: () => runtime.current?.interact(),
    answer: (correct: boolean) => runtime.current?.answer(correct),
    retry: () => runtime.current?.retry(),
  }
}

export type Learning = ReturnType<typeof useExperimentLearning>
