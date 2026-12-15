import { useState } from 'react'
import { useAuth } from '../auth/context'
import { useAccountQuery } from '../account/query'
import type { AccountClient } from '../account/query'
import { experiments, findExperiment, laboratories } from '../labs/registry'
import {
  Action,
  Button,
  Card,
  ConfirmDialog,
  Empty,
  Loading,
  Notice,
  PageHeading,
} from '../shared/ui'
import type { LearningSession, Progress, QuizAttempt, SavedExperiment } from '../supabase/types'
import { formatDuration, learningSummary } from './summary'

const pageSize = 250
type PageResult<T> = { data: T[] | null; error: unknown }
async function collect<T>(read: (start: number, end: number) => PromiseLike<PageResult<T>>) {
  const rows: T[] = []
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await read(start, start + pageSize - 1)
    if (error || !data) throw error ?? new Error('Missing data.')
    rows.push(...data)
    if (data.length < pageSize) return rows
  }
}

async function readDashboard(client: AccountClient, owner: string, signal: AbortSignal) {
  const [progress, sessions, quizzes, saved] = await Promise.all([
    collect<Progress>((start, end) =>
      client
        .from('experiment_progress')
        .select('*')
        .eq('user_id', owner)
        .order('lab_id')
        .order('experiment_id')
        .range(start, end)
        .abortSignal(signal),
    ),
    collect<LearningSession>((start, end) =>
      client
        .from('learning_sessions')
        .select('*')
        .eq('user_id', owner)
        .order('id')
        .range(start, end)
        .abortSignal(signal),
    ),
    collect<QuizAttempt>((start, end) =>
      client
        .from('quiz_attempts')
        .select('*')
        .eq('user_id', owner)
        .order('id')
        .range(start, end)
        .abortSignal(signal),
    ),
    client
      .from('saved_experiments')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', owner)
      .abortSignal(signal),
  ])
  if (saved.error || saved.count === null)
    throw saved.error ?? new Error('Missing saved experiments count.')
  return { progress, sessions, quizzes, savedCount: saved.count }
}

export function Dashboard() {
  const { data, error, loading, retry } = useAccountQuery(readDashboard)
  return (
    <>
      <PageHeading title="Learning dashboard">
        Review your activity across the laboratories.
      </PageHeading>
      {loading && <Loading>Loading learning activity…</Loading>}
      {error && (
        <div className="form-stack">
          <Notice error>Learning activity could not be loaded.</Notice>
          <Button className="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {data && <DashboardDetails data={data} />}
    </>
  )
}

function DashboardDetails({ data }: { data: Awaited<ReturnType<typeof readDashboard>> }) {
  const summary = learningSummary(data.progress, data.sessions, data.quizzes, experiments)
  const overall = summary.completion()
  const activity = [...data.progress]
    .sort((left, right) => Date.parse(right.last_accessed_at) - Date.parse(left.last_accessed_at))
    .slice(0, 8)
  return (
    <div className="form-stack">
      <div className="summary-grid">
        <Metric label="Experiments completed" value={summary.completed} />
        <Metric label="Experiments in progress" value={summary.inProgress} />
        <Metric label="Active learning time" value={formatDuration(summary.totalSeconds)} />
        <Metric
          label="Current streak"
          value={`${summary.streak} ${summary.streak === 1 ? 'day' : 'days'}`}
        />
      </div>
      <Card className="form-stack">
        <h2>Subject progress</h2>
        <p>
          {overall.percent === null
            ? 'Completion percentages will appear when experiments are available.'
            : `${overall.count} of ${overall.total} published experiments completed (${overall.percent}%).`}
        </p>
        <ul className="list-rows">
          {laboratories.map(({ id, name }) => {
            const lab = summary.completion(id)
            return (
              <li key={id}>
                {name}
                <span>
                  {lab.percent === null
                    ? 'No experiments available'
                    : `${lab.count} / ${lab.total} · ${lab.percent}%`}
                </span>
              </li>
            )
          })}
        </ul>
      </Card>
      <Card>
        <h2>Recent activity</h2>
        {activity.length === 0 ? (
          <Empty title="No recorded activity">
            Experiments you start will appear here when they are available.
          </Empty>
        ) : (
          <ul className="list-rows mt-4">
            {activity.map((entry) => (
              <li key={entry.lab_id + '/' + entry.experiment_id}>
                <span>
                  {experiments.find(
                    (item) => item.labId === entry.lab_id && item.id === entry.experiment_id,
                  )?.title ?? entry.experiment_id}
                </span>
                <span>
                  {new Date(entry.last_accessed_at).toLocaleDateString()} ·{' '}
                  {entry.completed_at ? 'Completed' : 'In progress'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="summary-grid">
        <Card className="form-stack">
          <h2>Saved experiments</h2>
          <p>{data.savedCount} saved</p>
          <Action to="/saved-experiments" secondary>
            View saved experiments
          </Action>
        </Card>
        <Card className="form-stack">
          <h2>Quiz performance</h2>
          <p>
            {summary.quizCount} attempts
            {summary.accuracy !== null && ` · ${summary.accuracy}% accuracy`}
          </p>
          {summary.quizCount === 0 && <p>Quiz results will appear after your first attempt.</p>}
        </Card>
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <Card className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </Card>
  )
}

type SavedListItem = Omit<SavedExperiment, 'configuration'>
async function readSaved(client: AccountClient, owner: string, signal: AbortSignal) {
  return collect<SavedListItem>((start, end) =>
    client
      .from('saved_experiments')
      .select('id,user_id,title,lab_id,experiment_id,configuration_version,created_at,updated_at')
      .eq('user_id', owner)
      .order('updated_at', { ascending: false })
      .order('id')
      .range(start, end)
      .abortSignal(signal),
  )
}

export function SavedExperiments() {
  const { client, session } = useAuth()
  const { data, error, loading, retry } = useAccountQuery(readSaved)
  const [notice, setNotice] = useState('')
  const [deleteError, setDeleteError] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  async function remove(id: string) {
    if (!client || !session || deleting) return
    setDeleting(id)
    setNotice('')
    setDeleteError(false)
    try {
      const { error: failure } = await client
        .from('saved_experiments')
        .delete()
        .eq('user_id', session.user.id)
        .eq('id', id)
      if (failure) throw failure
      setNotice('Saved experiment removed.')
      retry()
    } catch {
      setDeleteError(true)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <>
      <PageHeading title="Saved experiments">
        Find your bookmarks and saved configurations.
      </PageHeading>
      {notice && <Notice>{notice}</Notice>}
      {deleteError && <Notice error>The saved experiment could not be removed. Try again.</Notice>}
      {loading && <Loading>Loading saved experiments…</Loading>}
      {error && (
        <div className="form-stack">
          <Notice error>Saved experiments could not be loaded.</Notice>
          <Button className="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {data && (
        <Card className="form-stack">
          {data.length === 0 ? (
            <>
              <Empty title="No saved experiments yet">
                Experiments you explicitly save will be listed here.
              </Empty>
              <Action to="/laboratories" secondary>
                Browse laboratories
              </Action>
            </>
          ) : (
            <ul className="list-rows">
              {data.map((item) => (
                <li key={item.id}>
                  <div>
                    <h2>{item.title}</h2>
                    <p>
                      {laboratories.find((lab) => lab.id === item.lab_id)?.name ?? item.lab_id} ·{' '}
                      {new Date(item.updated_at).toLocaleDateString()}
                    </p>
                    {laboratories.some(
                      (lab) => lab.id === item.lab_id && findExperiment(lab.id, item.experiment_id),
                    ) && (
                      <Action
                        to={`/laboratories/${item.lab_id}/${item.experiment_id}?saved=${encodeURIComponent(item.id)}`}
                        secondary
                      >
                        Open configuration
                      </Action>
                    )}
                  </div>
                  {deleting === item.id ? (
                    <span role="status">Removing…</span>
                  ) : (
                    <ConfirmDialog
                      title={`Remove ${item.title}?`}
                      label="Remove"
                      onConfirm={() => {
                        void remove(item.id)
                      }}
                    >
                      This removes the saved copy from your account.
                    </ConfirmDialog>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  )
}
