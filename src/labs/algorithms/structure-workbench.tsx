import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ExperimentWorkspace } from '../../simulation/workspace'
import { Playback, usePlayback } from '../../simulation/playback'
import { Button, Field, Notice } from '../../shared/ui'
import type { Json } from '../../supabase/types'
import type { ExperimentDefinition } from '../registry'
import { Checkpoint, SaveConfiguration } from '../../learning/experiment-tools'
import { Pseudocode } from './pseudocode'
import { MAX_ITEMS, parseInteger, parseValues } from './inputs'
import type { LinearInput } from './linear-config'
import type { Operation, OperationResult, OperationSpec } from './operations'
import { useExperimentLearning } from '../../learning/use-learning'

export type StructureModel<State> = {
  create(input: LinearInput): State
  build?(input: LinearInput): OperationResult<State>
  accepts(value: unknown): value is LinearInput
  configure(state: State): LinearInput
  operate(state: State, operation: Operation): OperationResult<State>
  render(state: State, active: readonly number[]): ReactNode
  operations: readonly OperationSpec[]
  description: string
  pseudocode: readonly string[]
  challenge: {
    input: LinearInput
    prompt: string
    answer(operation: Operation, outcome: OperationResult<State>): string | null
  }
}

export function StructureWorkbench<State>({
  experiment,
  model,
  restored,
  store,
}: {
  experiment: ExperimentDefinition
  model: StructureModel<State>
  restored: Json | undefined
  store: (configuration: Json) => void
}) {
  const initial = model.accepts(restored) ? restored : model.challenge.input
  const [state, setState] = useState(() => model.create(initial))
  const [values, setValues] = useState(initial.values.join(', '))
  const [capacity, setCapacity] = useState(String(initial.capacity ?? 8))
  const [selected, setSelected] = useState(model.operations[0]!.id)
  const [error, setError] = useState('')
  const [challenge, setChallenge] = useState(false)
  const [expected, setExpected] = useState<string | null>(null)
  const [lastOperation, setLastOperation] = useState<{
    outcome: OperationResult<State>
    sequence: number
  } | null>(null)
  const sequence = useRef(0)
  const learning = useExperimentLearning(experiment.id)
  const spec = model.operations.find((item) => item.id === selected)!
  const circular = initial.capacity !== undefined
  const configuration = model.configure(state)

  function establish(input: LinearInput, isChallenge: boolean, build?: OperationResult<State>) {
    const next = build?.state ?? model.create(input)
    setState(next)
    setLastOperation(build ? { outcome: build, sequence: ++sequence.current } : null)
    setExpected(null)
    setChallenge(isChallenge)
    setError('')
    store(model.configure(next))
    learning.interact()
  }

  function seed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const input: LinearInput = { values: parseValues(values) }
      if (circular) {
        input.front = 0
        input.capacity = parseInteger(capacity, 'Capacity', 1, MAX_ITEMS)
      }
      establish(input, false, model.build?.(input))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not apply this input.')
    }
  }

  function applyOperation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const fields = new FormData(event.currentTarget)
      const operation: Operation = { id: selected }
      if (spec.index)
        operation.index = parseInteger(String(fields.get('index')), 'Index', 0, MAX_ITEMS)
      if (spec.value) operation.value = parseInteger(String(fields.get('value')), 'Value')
      const outcome = model.operate(state, operation)
      setState(outcome.state)
      setLastOperation({ outcome, sequence: ++sequence.current })
      setExpected(challenge ? model.challenge.answer(operation, outcome) : null)
      setChallenge(false)
      setError('')
      store(model.configure(outcome.state))
      learning.interact()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The operation failed.')
    }
  }

  function loadChallenge() {
    const example = model.challenge.input
    setValues(example.values.join(', '))
    if (example.capacity !== undefined) setCapacity(String(example.capacity))
    establish(example, true)
  }

  return (
    <div className="form-stack">
      <section className="card form-stack">
        <h2>Starting values</h2>
        <form className="form-stack" onSubmit={seed}>
          <Field
            label="Values (comma-separated)"
            value={values}
            maxLength={256}
            onChange={(event) => setValues(event.target.value)}
          />
          {circular && (
            <Field
              label="Ring capacity"
              value={capacity}
              maxLength={3}
              onChange={(event) => setCapacity(event.target.value)}
            />
          )}
          <p>
            Use up to {MAX_ITEMS} whole numbers between −999 and 999. Leave blank for an empty
            structure.
          </p>
          <Button type="submit">Apply starting values</Button>
        </form>
        <SaveConfiguration experiment={experiment} configuration={configuration} />
      </section>
      <ExperimentWorkspace
        stage={
          <div className="form-stack">
            <h2>Current structure</h2>
            {model.render(state, [])}
            <form onSubmit={applyOperation} className="form-stack">
              <label className="field">
                Operation
                <select value={selected} onChange={(event) => setSelected(event.target.value)}>
                  {model.operations.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <div key={spec.id} className="lab-actions">
                {spec.index && <Field label="Index" name="index" required maxLength={3} />}
                {spec.value && <Field label="Value" name="value" required maxLength={8} />}
                <Button type="submit">Run operation</Button>
              </div>
            </form>
            {error && <Notice error>{error}</Notice>}
            {lastOperation && (
              <div className="form-stack">
                <Notice>{lastOperation.outcome.message}</Notice>
                <OperationReplay
                  key={lastOperation.sequence}
                  outcome={lastOperation.outcome}
                  model={model}
                  interact={learning.interact}
                />
              </div>
            )}
          </div>
        }
        instructions={
          <div className="form-stack">
            <h2>How it works</h2>
            <p>{model.description}</p>
            <Pseudocode lines={model.pseudocode} active={-1} />
          </div>
        }
        inspector={
          <Checkpoint
            objective={experiment.objectives[0] ?? ''}
            prompt={model.challenge.prompt}
            expected={expected}
            onLoad={loadChallenge}
            learning={learning}
          />
        }
      />
    </div>
  )
}

function OperationReplay<State>({
  outcome,
  model,
  interact,
}: {
  outcome: OperationResult<State>
  model: StructureModel<State>
  interact: () => void
}) {
  const controls = usePlayback(outcome.steps.length - 1)
  const frame = outcome.steps[controls.step]!
  return (
    <details
      className="form-stack"
      onToggle={(event) => {
        if (!event.currentTarget.open) controls.pause()
        else interact()
      }}
    >
      <summary>Inspect operation steps</summary>
      <div className="form-stack mt-3">
        <p aria-live={controls.playing ? 'off' : 'polite'}>{frame.explanation}</p>
        {model.render(frame.state.structure, frame.state.active)}
        <Playback controls={controls} onInteraction={interact} />
        <Pseudocode lines={model.pseudocode} active={frame.line} />
      </div>
    </details>
  )
}
