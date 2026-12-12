import { useEffect, useRef, useState } from 'react'
import type { ReactNode, FormEvent } from 'react'
import { useAuth } from '../../auth/context'
import { localDrafts } from '../../learning/local'
import { loadSavedConfiguration, saveExperiment, validConfiguration } from '../../learning/records'
import type { Json } from '../../supabase/types'
import type { ExperimentDefinition } from '../registry'
import { Button, ConfirmDialog, Field, Loading, Notice } from '../../shared/ui'
import type { Learning } from './use-learning'

type DraftResult = { configuration: Json | undefined; warning?: string }

export function DraftSource({
  experiment,
  savedId,
  children,
}: {
  experiment: ExperimentDefinition
  savedId: string | null
  children: (configuration: Json | undefined, store: (configuration: Json) => void) => ReactNode
}) {
  const { client, session } = useAuth()
  const owner = session?.user.id
  const { id, configurationVersion } = experiment
  const key = `draft:${owner ?? 'guest'}:algorithms:${id}`
  const [result, setResult] = useState<DraftResult>()
  const [storeFailed, setStoreFailed] = useState(false)

  useEffect(() => {
    let active = true
    async function read(): Promise<DraftResult> {
      let warning: string | undefined
      if (savedId) {
        try {
          if (
            !owner ||
            !client ||
            !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(savedId)
          ) {
            throw new Error('Invalid account save request.')
          }
          const saved = await loadSavedConfiguration(client, owner, savedId)
          if (!saved || saved.lab_id !== 'algorithms' || saved.experiment_id !== id) {
            throw new Error('This save does not belong to the experiment.')
          }
          return { configuration: saved.configuration ?? undefined }
        } catch {
          warning =
            'This account save could not be restored. Your device draft is used when available.'
        }
      }
      try {
        const draft = await localDrafts.read(key)
        const configuration =
          draft && validConfiguration('algorithms', id, draft.version, draft.configuration)
            ? draft.configuration
            : undefined
        if (draft && configuration === undefined)
          warning ??= 'This device draft is incompatible with the current experiment.'
        return { configuration, warning }
      } catch {
        return {
          configuration: undefined,
          warning: warning ?? 'Device drafts are unavailable in this browser.',
        }
      }
    }
    void read().then((data) => {
      if (active) setResult(data)
    })
    return () => {
      active = false
    }
  }, [client, owner, id, key, savedId])

  function store(configuration: Json) {
    if (!validConfiguration('algorithms', id, configurationVersion, configuration)) return
    void localDrafts
      .save(key, { version: configurationVersion, configuration, updatedAt: Date.now() })
      .then(() => setStoreFailed(false))
      .catch(() => setStoreFailed(true))
  }

  if (!result) return <Loading>Opening workspace…</Loading>
  return (
    <>
      {result.warning && <Notice error>{result.warning}</Notice>}
      {storeFailed && (
        <Notice error>Your device draft could not be saved. The experiment is still usable.</Notice>
      )}
      {children(result.configuration, store)}
    </>
  )
}

export function SaveConfiguration({
  experiment,
  configuration,
}: {
  experiment: ExperimentDefinition
  configuration: Json | null
}) {
  const { client, session } = useAuth()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const request = useRef<{ id: string; contents: string } | null>(null)

  async function save() {
    if (!client || !session || !configuration || busy) return
    const contents = JSON.stringify(configuration)
    if (request.current?.contents !== contents)
      request.current = { contents, id: crypto.randomUUID() }
    setBusy(true)
    setNotice('')
    setError(false)
    try {
      await saveExperiment(client, session.user.id, {
        id: request.current.id,
        labId: 'algorithms',
        experimentId: experiment.id,
        title: experiment.title,
        version: experiment.configurationVersion,
        configuration,
      })
      setNotice('Configuration saved to your account. Open it from Saved experiments.')
    } catch {
      setError(true)
      setNotice('Account save failed. Your device draft is separate. Try again when connected.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="form-stack">
      <p>Applied configurations are kept as a draft on this device. An account save is optional.</p>
      {session && configuration && !busy && (
        <ConfirmDialog
          label="Save to account"
          title="Upload this configuration to your account?"
          onConfirm={() => {
            void save()
          }}
        >
          This uploads the applied values and settings to your account. Learning results sync
          separately.
        </ConfirmDialog>
      )}
      {session && !configuration && <p>Apply a valid configuration to enable account saving.</p>}
      {!session && <p>Sign in to save a separate account copy.</p>}
      {busy && <Loading>Saving configuration…</Loading>}
      {notice && <Notice error={error}>{notice}</Notice>}
    </div>
  )
}

export function Checkpoint({
  objective,
  prompt,
  expected,
  onLoad,
  learning,
  loadLabel = 'Load challenge',
}: {
  objective: string
  prompt: string
  expected: string | null
  onLoad: () => void
  learning: Learning
  loadLabel?: string
}) {
  const [message, setMessage] = useState('')
  const [correct, setCorrect] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (expected === null) return
    const answer = String(new FormData(event.currentTarget).get('answer') ?? '')
    const normalize = (value: string) =>
      value
        .trim()
        .toLowerCase()
        .replace(/[\s,]+/g, ',')
    const passed = normalize(answer) === normalize(expected)
    learning.answer(passed)
    setCorrect(passed)
    setMessage(
      passed
        ? 'Correct. Learning objective completed.'
        : 'Try again. Check the observed state or result.',
    )
  }
  return (
    <section className="form-stack">
      <h2>Learning objective</h2>
      <p>{objective}</p>
      {learning.done && <p>Completed for this profile.</p>}
      <Button
        className="secondary"
        onClick={() => {
          setMessage('')
          onLoad()
        }}
      >
        {loadLabel}
      </Button>
      <form onSubmit={submit} className="form-stack">
        <Field label={prompt} name="answer" required maxLength={120} />
        <Button type="submit" disabled={expected === null}>
          Check answer
        </Button>
      </form>
      {message && <Notice error={!correct}>{message}</Notice>}
      {learning.status === 'pending' && (
        <div className="form-stack">
          <p>Progress is queued on this device. It syncs when the connection is available.</p>
          <Button className="secondary" onClick={learning.retry}>
            Retry progress sync
          </Button>
        </div>
      )}
      {learning.status === 'error' && (
        <Notice error>Progress storage is unavailable. The experiment is still usable.</Notice>
      )}
    </section>
  )
}

export function Pseudocode({ lines, active }: { lines: readonly string[]; active: number }) {
  return (
    <section className="form-stack">
      <h2>Pseudocode</h2>
      <ol className="lab-code">
        {lines.map((line, i) => (
          <li key={i} aria-current={active === i ? 'step' : undefined}>
            <code>{line}</code>
          </li>
        ))}
      </ol>
    </section>
  )
}
