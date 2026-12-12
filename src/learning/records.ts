import type { AccountClient } from '../account/query'
import { findExperiment, laboratories } from '../labs/registry'
import type { LabId } from '../labs/registry'
import type { Insert, Json } from '../supabase/types'

type ProgressWrite = Required<
  Pick<
    Insert<'experiment_progress'>,
    'lab_id' | 'experiment_id' | 'started_at' | 'last_accessed_at' | 'completed_at'
  >
>
type SessionWrite = Pick<
  Insert<'learning_sessions'>,
  'id' | 'lab_id' | 'experiment_id' | 'started_at' | 'duration_seconds'
>
type QuizWrite = Required<
  Pick<
    Insert<'quiz_attempts'>,
    'id' | 'lab_id' | 'quiz_id' | 'total_questions' | 'correct_answers' | 'attempted_at'
  >
>
export type LearningEvent =
  | { kind: 'progress'; data: ProgressWrite }
  | { kind: 'session'; data: SessionWrite }
  | { kind: 'quiz'; data: QuizWrite }

export async function writeLearningEvent(
  client: AccountClient,
  userId: string,
  event: LearningEvent,
  signal?: AbortSignal,
) {
  const options = { onConflict: 'id', ignoreDuplicates: true }
  const request =
    event.kind === 'progress'
      ? client
          .from('experiment_progress')
          .upsert(
            { ...event.data, user_id: userId },
            { onConflict: 'user_id,lab_id,experiment_id' },
          )
      : event.kind === 'session'
        ? client.from('learning_sessions').upsert({ ...event.data, user_id: userId }, options)
        : client.from('quiz_attempts').upsert({ ...event.data, user_id: userId }, options)
  const result = await (signal ? request.abortSignal(signal) : request)
  if (result.error) throw result.error
}

export function validConfiguration(
  labId: LabId,
  experimentId: string,
  version: number,
  value: unknown,
): value is Json {
  const definition = findExperiment(labId, experimentId)
  if (
    !definition ||
    definition.configurationVersion !== version ||
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !definition.validateConfiguration(value)
  )
    return false
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length <= 65536
  } catch {
    return false
  }
}

export async function saveExperiment(
  client: AccountClient,
  userId: string,
  saved: {
    id: string
    labId: LabId
    experimentId: string
    title: string
    version: number
    configuration: unknown
  },
) {
  const { labId, experimentId, version, configuration } = saved
  const title = saved.title.trim()
  if (!findExperiment(labId, experimentId) || !title || title.length > 120) {
    throw new Error('The experiment or title is invalid.')
  }
  if (configuration === null) {
    if (version !== 1) throw new Error('The bookmark version is invalid.')
  } else if (!validConfiguration(labId, experimentId, version, configuration)) {
    throw new Error('The experiment configuration is invalid.')
  }
  const { error } = await client.from('saved_experiments').upsert({
    id: saved.id,
    user_id: userId,
    lab_id: saved.labId,
    experiment_id: saved.experimentId,
    title,
    configuration_version: version,
    configuration,
  })
  if (error) throw error
}

export async function loadSavedConfiguration(client: AccountClient, userId: string, id: string) {
  const { data, error } = await client
    .from('saved_experiments')
    .select('*')
    .eq('user_id', userId)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  if (!data || data.configuration === null) return data
  const lab = laboratories.find((entry) => entry.id === data.lab_id)
  if (
    !lab ||
    !validConfiguration(lab.id, data.experiment_id, data.configuration_version, data.configuration)
  ) {
    throw new Error('This configuration needs a compatible experiment or a version upgrade.')
  }
  return data
}

export async function readExperimentProgress(
  client: AccountClient,
  userId: string,
  labId: LabId,
  experimentId: string,
  signal?: AbortSignal,
) {
  const request = client
    .from('experiment_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('lab_id', labId)
    .eq('experiment_id', experimentId)
  const { data, error } = await (signal ? request.abortSignal(signal) : request).maybeSingle()
  if (error) throw error
  return data
}
