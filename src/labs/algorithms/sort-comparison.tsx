import { useRef, useState } from 'react'
import { Playback, usePlayback } from '../../simulation/playback'
import { Button, Notice } from '../../shared/ui'
import { runArray, sortingIds } from './array-engine'
import type { ArrayRun, SortId } from './array-engine'
import { algorithmExperiments } from './catalog'
import { arrayEducation } from './education'
import type { ArrayInput } from './inputs'

const practiceInput = { values: [1, 2, 3, 4], target: 0 }
const practiceSorts = ['bubble-sort', 'selection-sort'] as const

function sortTitle(id: SortId) {
  return algorithmExperiments.find((experiment) => experiment.id === id)!.title
}

type Pair = { left: SortId; right: SortId; input: ArrayInput; practice: boolean; sequence: number }

export function SortComparison({
  id,
  input,
  interact,
}: {
  id: SortId
  input: ArrayInput
  interact: () => void
}) {
  const [other, setOther] = useState<SortId>(id === 'merge-sort' ? 'bubble-sort' : 'merge-sort')
  const [pair, setPair] = useState<Pair | null>(null)
  const sequence = useRef(0)
  const choices = sortingIds.filter((entry) => entry !== id)

  function show(left: SortId, right: SortId, values: ArrayInput, practice: boolean) {
    setPair({ left, right, input: values, practice, sequence: ++sequence.current })
    interact()
  }

  return (
    <section className="card form-stack" aria-label="Compare sorting algorithms">
      <h2>Compare sorting algorithms</h2>
      <p>
        Compare two sorts on the same values. Each timeline position shows that step of each trace.
        A completed sort keeps its final state.
      </p>
      <div className="lab-actions">
        <label className="field">
          Compare with
          <select
            value={other}
            onChange={(event) => {
              const choice = choices.find((entry) => entry === event.target.value)
              if (choice) {
                setOther(choice)
                setPair(null)
              }
            }}
          >
            {choices.map((choice) => (
              <option value={choice} key={choice}>
                {sortTitle(choice)}
              </option>
            ))}
          </select>
        </label>
        <Button className="secondary" onClick={() => show(id, other, input, false)}>
          Compare current input
        </Button>
        <Button
          className="secondary"
          onClick={() => show(practiceSorts[0], practiceSorts[1], practiceInput, true)}
        >
          Load sorted-input practice
        </Button>
      </div>
      {pair && <ComparisonPlayback pair={pair} key={pair.sequence} interact={interact} />}
    </section>
  )
}

function ComparisonPlayback({ pair, interact }: { pair: Pair; interact: () => void }) {
  const [runs] = useState(() => ({
    left: runArray(pair.left, pair.input),
    right: runArray(pair.right, pair.input),
  }))
  const controls = usePlayback(Math.max(runs.left.steps.length, runs.right.steps.length) - 1)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('')
  const end = controls.step === controls.stepCount
  return (
    <>
      <p>Starting values {pair.input.values.join(', ') || '(empty array)'}.</p>
      <div className="lab-comparison">
        <ComparedSort id={pair.left} run={runs.left} step={controls.step} />
        <ComparedSort id={pair.right} run={runs.right} step={controls.step} />
      </div>
      <Playback controls={controls} onInteraction={interact} />
      <p>Compare operation counts. Playback speed only controls how quickly steps appear.</p>
      {pair.practice && (
        <form
          className="form-stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (!end) return
            const left = runs.left.counters.comparisons
            const right = runs.right.counters.comparisons
            const expected = left === right ? 'tie' : left < right ? 'left' : 'right'
            setFeedback(
              answer === expected
                ? `Correct. ${sortTitle(pair.left)} made ${left} comparisons. ${sortTitle(pair.right)} made ${right}.`
                : 'Compare the final comparison counters and try again.',
            )
            interact()
          }}
        >
          <label className="field">
            Which sort made fewer key comparisons on this input?
            <select
              value={answer}
              onChange={(event) => {
                setAnswer(event.target.value)
                setFeedback('')
              }}
            >
              <option value="">Choose an answer</option>
              <option value="left">{sortTitle(pair.left)}</option>
              <option value="right">{sortTitle(pair.right)}</option>
              <option value="tie">Both made the same number</option>
            </select>
          </label>
          <Button type="submit" disabled={!end || !answer}>
            Check practice answer
          </Button>
          {end && feedback && <Notice>{feedback}</Notice>}
        </form>
      )}
    </>
  )
}

function ComparedSort({ id, run, step }: { id: SortId; run: ArrayRun; step: number }) {
  const index = Math.min(step, run.steps.length - 1)
  const frame = run.steps[index]!
  const { comparisons, swaps, writes } = frame.state.counters
  return (
    <section className="card form-stack" aria-label={sortTitle(id)}>
      <h3>{sortTitle(id)}</h3>
      <p>{frame.explanation}</p>
      <ol className="lab-array" aria-label={`${sortTitle(id)} array`}>
        {frame.state.items.map((item, position) => (
          <li
            key={position}
            data-active={frame.state.active.includes(position)}
            data-settled={frame.state.settled.includes(position)}
          >
            {frame.state.view.held?.position === position
              ? 'Open'
              : `${item.value} (#${item.id + 1})`}
          </li>
        ))}
      </ol>
      <p>
        Comparisons {comparisons} · Swaps {swaps} · Writes {writes}
      </p>
      <p>{arrayEducation[id].complexity}</p>
    </section>
  )
}
