import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ExperimentWorkspace } from '../../simulation/workspace'
import { Playback, usePlayback } from '../../simulation/playback'
import { Button, Field, Notice } from '../../shared/ui'
import type { Json } from '../../supabase/types'
import type { ExperimentDefinition } from '../registry'
import { isSearching, runArray } from './array-engine'
import type { ArrayExperimentId, ArrayRun, ArrayState } from './array-engine'
import { arrayEducation } from './education'
import { Checkpoint, Pseudocode, SaveConfiguration } from './experiment-tools'
import { MAX_ITEMS, MAX_VALUE, parseInteger, parseValues, validArrayInput } from './inputs'
import type { ArrayInput } from './inputs'
import { useExperimentLearning } from './use-learning'
import type { Learning } from './use-learning'
import { TreeDiagram } from './tree-diagram'
import { SortComparison } from './sort-comparison'

const examples = [
  ['Mixed values', [5, -2, 8, 1, 4]],
  ['Already sorted', [-3, 0, 1, 4, 7]],
  ['Reverse order', [9, 6, 4, 0, -2]],
  ['Duplicates', [4, -1, 4, 2, 2]],
  ['Negative values', [-2, -9, -1, -5]],
  ['Single value', [4]],
  ['Empty array', []],
] as const

type Execution = { run: ArrayRun; configuration: ArrayInput; challenge: boolean; sequence: number }

export function ArrayWorkbench({
  id,
  experiment,
  restored,
  store,
}: {
  id: ArrayExperimentId
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (configuration: Json) => void
}) {
  const searching = isSearching(id)
  const lesson = arrayEducation[id]
  const defaultValues = id === 'binary-search' ? examples[1][1] : examples[0][1]
  const initial = validArrayInput(restored) ? restored : { values: [...defaultValues], target: 4 }
  const [values, setValues] = useState(initial.values.join(', '))
  const [target, setTarget] = useState(String(initial.target))
  const [error, setError] = useState('')
  const [execution, setExecution] = useState<Execution | null>(() => {
    if (!validArrayInput(restored)) return null
    try {
      return { run: runArray(id, restored), configuration: restored, challenge: false, sequence: 0 }
    } catch {
      return null
    }
  })
  const sequence = useRef(0)
  const learning = useExperimentLearning(id)

  function invalidate() {
    setExecution(null)
    setError('')
  }
  function apply(configuration: ArrayInput, challenge = false) {
    const run = runArray(id, configuration)
    setExecution({ run, configuration, challenge, sequence: ++sequence.current })
    setError('')
    store(configuration)
    learning.interact()
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      apply({ values: parseValues(values), target: searching ? parseInteger(target, 'Target') : 0 })
    } catch (failure) {
      setExecution(null)
      setError(failure instanceof Error ? failure.message : 'The run could not be created.')
    }
  }
  function loadChallenge() {
    const configuration = lesson.challenge.config
    setValues(configuration.values.join(', '))
    setTarget(String(configuration.target))
    apply(configuration, true)
  }

  return (
    <div className="form-stack">
      <section className="card form-stack">
        <h2>Array input</h2>
        <form onSubmit={submit} className="form-stack">
          <Field
            label="Values (comma-separated)"
            value={values}
            maxLength={256}
            onChange={(event) => {
              setValues(event.target.value)
              invalidate()
            }}
          />
          <p>
            Enter up to {MAX_ITEMS} whole numbers from −{MAX_VALUE} to {MAX_VALUE}. Leave blank for
            an empty array.
          </p>
          {searching && (
            <Field
              label="Target"
              value={target}
              maxLength={8}
              onChange={(event) => {
                setTarget(event.target.value)
                invalidate()
              }}
            />
          )}
          <div className="lab-actions">
            <label className="field">
              Example
              <select
                defaultValue=""
                onChange={(event) => {
                  const example = examples[Number(event.target.value)]
                  if (event.target.value !== '' && example) {
                    setValues(example[1].join(', '))
                    invalidate()
                  }
                }}
              >
                <option value="">Choose an example</option>
                {examples.map(([name], i) => (
                  <option value={i} key={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <Button
              className="secondary"
              onClick={() => {
                const sample = Array.from(
                  crypto.getRandomValues(new Uint8Array(8)),
                  (value) => (value % 19) - 9,
                )
                if (id === 'binary-search') sample.sort((a, b) => a - b)
                setValues(sample.join(', '))
                invalidate()
              }}
            >
              {id === 'binary-search' ? 'Generate sorted example' : 'Generate example'}
            </Button>
            <Button type="submit">Generate trace</Button>
          </div>
        </form>
        {error && <Notice error>{error}</Notice>}
        <SaveConfiguration
          experiment={experiment}
          configuration={execution?.configuration ?? null}
        />
      </section>
      {execution ? (
        <ArrayPlayback
          key={execution.sequence}
          id={id}
          execution={execution}
          learning={learning}
          objective={experiment.objectives[0] ?? ''}
          loadChallenge={loadChallenge}
        />
      ) : (
        <ExperimentWorkspace
          stage={
            <div className="form-stack">
              <h2>Array visualization</h2>
              <p>Generate a trace or load the guided challenge to see the steps.</p>
              <Checkpoint
                objective={experiment.objectives[0] ?? ''}
                prompt={lesson.challenge.question}
                expected={null}
                onLoad={loadChallenge}
                learning={learning}
              />
            </div>
          }
          instructions={<ArrayInstructions id={id} active={-1} />}
        />
      )}
      {execution && !isSearching(id) && (
        <SortComparison
          key={`comparison:${execution.sequence}`}
          id={id}
          input={execution.configuration}
          interact={learning.interact}
        />
      )}
    </div>
  )
}

function ArrayPlayback({
  id,
  execution,
  learning,
  objective,
  loadChallenge,
}: {
  id: ArrayExperimentId
  execution: Execution
  learning: Learning
  objective: string
  loadChallenge: () => void
}) {
  const { run, challenge } = execution
  const controls = usePlayback(run.steps.length - 1)
  const frame = run.steps[controls.step]!
  const final = controls.step === controls.stepCount
  const { state } = frame
  const inspected = state.active.map((i) => `index ${i}`).join(' and ')
  let expected: string | null = null
  if (challenge && final) {
    const value = isSearching(id)
      ? run.found
      : id === 'selection-sort'
        ? run.counters.comparisons
        : id === 'heap-sort'
          ? run.counters.swaps
          : id === 'quick-sort'
            ? (run.steps.find((step) => step.kind === 'selection' && step.state.view.pivot)?.state
                .active[0] ?? null)
            : run.items.findIndex((item) => item.id === 0)
    if (value !== null) expected = String(value)
  }

  return (
    <ExperimentWorkspace
      stage={
        <div className="form-stack">
          <h2>Array visualization</h2>
          <p className="lab-phase">{state.phase}</p>
          <p aria-live={controls.playing ? 'off' : 'polite'}>{frame.explanation}</p>
          <ol className="lab-array" aria-label="Current array">
            {state.items.map((item, index) => (
              <li
                key={index}
                data-active={state.active.includes(index)}
                data-settled={state.settled.includes(index)}
              >
                <span>Index {index}</span>
                {state.view.held?.position === index ? (
                  <strong>Open</strong>
                ) : (
                  <>
                    <strong>{item.value}</strong>
                    <span>Item #{item.id + 1}</span>
                  </>
                )}
              </li>
            ))}
          </ol>
          {!state.items.length && <p>The array is empty.</p>}
          <SortInspection state={state} />
          <dl className="lab-metrics">
            <div>
              <dt>Comparisons</dt>
              <dd>{state.counters.comparisons}</dd>
            </div>
            {!isSearching(id) && (
              <>
                <div>
                  <dt>Swaps</dt>
                  <dd>{state.counters.swaps}</dd>
                </div>
                <div>
                  <dt>Writes</dt>
                  <dd>{state.counters.writes}</dd>
                </div>
              </>
            )}
          </dl>
          {state.range && (
            <p>
              Active range {state.range[0]}–{state.range[1]} (inclusive).
            </p>
          )}
          {inspected && <p>Highlighted {inspected}.</p>}
          {state.found !== null && !final && <p>Candidate match at index {state.found}.</p>}
          {final && (
            <p>
              <strong>Result</strong> {run.result}
            </p>
          )}
        </div>
      }
      controls={<Playback controls={controls} onInteraction={learning.interact} />}
      instructions={<ArrayInstructions id={id} active={frame.line} />}
      inspector={
        <Checkpoint
          objective={objective}
          prompt={arrayEducation[id].challenge.question}
          expected={expected}
          onLoad={loadChallenge}
          learning={learning}
        />
      }
    />
  )
}

function SortInspection({ state }: { state: ArrayState }) {
  const { heapSize, held, merge, pivot, stack } = state.view
  const heap =
    heapSize === undefined
      ? null
      : state.items.slice(0, heapSize).map((item, index) => ({
          id: index,
          value: item.value,
          left: 2 * index + 1 < heapSize ? 2 * index + 1 : null,
          right: 2 * index + 2 < heapSize ? 2 * index + 2 : null,
        }))
  return (
    <>
      {held && (
        <p>
          Held key {held.item.value} (item #{held.item.id + 1}). Open position {held.position}.
        </p>
      )}
      {pivot && (
        <p>
          Pivot {pivot.value} (item #{pivot.id + 1}).
        </p>
      )}
      {stack && stack.length > 0 && (
        <p>
          Recursive ranges, outermost first: {stack.map(([lo, hi]) => `[${lo}, ${hi}]`).join(' → ')}
          .
        </p>
      )}
      {merge && (
        <dl className="lab-metrics">
          <div>
            <dt>Left buffer remaining</dt>
            <dd>
              {merge.left
                .slice(merge.leftIndex)
                .map((item) => item.value)
                .join(', ') || 'Empty'}
            </dd>
          </div>
          <div>
            <dt>Right buffer remaining</dt>
            <dd>
              {merge.right
                .slice(merge.rightIndex)
                .map((item) => item.value)
                .join(', ') || 'Empty'}
            </dd>
          </div>
        </dl>
      )}
      {heap && (
        <TreeDiagram
          nodes={heap}
          root={heap.length ? 0 : null}
          active={state.active}
          label="Active max-heap tree"
        />
      )}
    </>
  )
}

function ArrayInstructions({ id, active }: { id: ArrayExperimentId; active: number }) {
  const lesson = arrayEducation[id]
  return (
    <div className="form-stack">
      <h2>How it works</h2>
      <p>{lesson.detail}</p>
      <p>
        {lesson.properties} {lesson.complexity}
      </p>
      <p>
        Each comparison checks two keys or a key and the target. An exchange counts as one swap and
        two writes. Shifts and inserts each count as one write. Playback does not add operations.
        Complexity describes the algorithm, while replay retains extra snapshots.
      </p>
      <Pseudocode lines={lesson.code} active={active} />
    </div>
  )
}
