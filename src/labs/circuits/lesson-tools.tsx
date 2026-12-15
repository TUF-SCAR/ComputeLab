import { useState } from 'react'
import { Checkpoint } from '../../learning/experiment-tools'
import type { Learning } from '../../learning/use-learning'
import { Button, Notice } from '../../shared/ui'
import type { Comparison } from './challenges'
import type { Lesson, Practice } from './lessons'
import type { Bit } from './model'

function combination(lesson: Lesson, bits: readonly Bit[]) {
  return lesson.design.inputs
    .map(
      (id, index) =>
        `${lesson.design.circuit.components.find((component) => component.id === id)!.label} = ${bits[index]}`,
    )
    .join(', ')
}

function outputName(lesson: Lesson, index: number) {
  return lesson.design.circuit.components.find(
    (component) => component.id === lesson.design.outputs[index],
  )!.label
}

export function LessonIntro({ lesson, load }: { lesson: Lesson; load: () => void }) {
  return (
    <details className="card" open>
      <summary>Learn</summary>
      <div className="form-stack mt-4">
        <p>{lesson.explanation}</p>
        <p>
          <strong>Prerequisites</strong> Read binary 0 and 1, and identify input and output pins.
          For multi-gate designs, start with the basic gate lessons.
        </p>
        <p>
          <strong>Boolean expression</strong> <code>{lesson.expression}</code>
        </p>
        <p>
          NOT inverts a bit. AND requires both bits, OR needs at least one, and XOR needs exactly
          one of two.
        </p>
        <p>
          <strong>Application</strong> {lesson.application}
        </p>
        <p>
          <strong>Common mistake</strong> {lesson.mistake}
        </p>
        <div>
          <Button className="secondary" onClick={load}>
            Load worked circuit
          </Button>
        </div>
      </div>
    </details>
  )
}

export function Construction({
  lesson,
  learning,
  objective,
  armed,
  comparison,
  error,
  load,
  check,
}: {
  lesson: Lesson
  learning: Learning
  objective: string
  armed: boolean
  comparison: Comparison | undefined
  error: string
  load: () => void
  check: () => void
}) {
  const { row, output, reason } = lesson.checkpoint
  const name = outputName(lesson, output)
  const expected = comparison?.passed ? String(lesson.expected(row)[output]) : null
  return (
    <div className="form-stack">
      <p>{lesson.task}</p>
      <div>
        <Button disabled={!armed} onClick={check}>
          Verify construction
        </Button>
      </div>
      {!armed && (
        <p>Load the challenge starter to begin. The worked circuit is available for studying.</p>
      )}
      {error && <Notice error>{error}</Notice>}
      {comparison && <ComparisonView comparison={comparison} />}
      <Checkpoint
        objective={objective}
        prompt={`What is ${name} when ${combination(lesson, row)}?`}
        expected={expected}
        onLoad={load}
        learning={learning}
        explanation={reason}
      />
    </div>
  )
}

function ComparisonView({ comparison }: { comparison: Comparison }) {
  const matching = comparison.rows.filter((row) => row.matches).length
  return (
    <div className="form-stack">
      <Notice error={!comparison.passed}>
        {matching} of {comparison.rows.length} rows match.
        {!comparison.methods && ' Use the required gate family for each named output.'}
        {comparison.passed && ' Answer the checkpoint to complete the objective.'}
      </Notice>
      <div
        className="circuit-table"
        tabIndex={0}
        role="region"
        aria-label="Expected and actual challenge values"
      >
        <table>
          <caption>Expected and actual values</caption>
          <thead>
            <tr>
              <th scope="col">
                {comparison.inputs.map((component) => component.label).join(', ')}
              </th>
              <th scope="col">
                {comparison.outputs.map((component) => component.label).join(', ')} expected
              </th>
              <th scope="col">Actual</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {comparison.rows.map((row, index) => (
              <tr key={index}>
                <td>{row.inputs.join(', ')}</td>
                <td>{row.expected.join(', ')}</td>
                <td>{row.outputs.join(', ')}</td>
                <td>{row.matches ? 'Match' : 'Mismatch'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function LessonPractice({ lesson }: { lesson: Lesson }) {
  const count = lesson.design.inputs.length
  const predict = (row: Bit[], output: number): Practice => {
    const name = outputName(lesson, output)
    const answer = String(lesson.expected(row)[output])
    return {
      question: `What is ${name} when ${combination(lesson, row)}?`,
      choices: ['0', '1', 'X'],
      answer,
      explanation: `${name} is ${answer} for this combination. ${lesson.explanation}`,
    }
  }
  const zeros: Bit[] = Array(count).fill(0)
  const high: Bit[] = Array(count).fill(1)
  const questions = [
    predict(zeros, 0),
    lesson.concept,
    predict(high, lesson.design.outputs.length - 1),
  ]
  return (
    <section className="form-stack">
      <h2>Exam-style practice</h2>
      {questions.map((question) => (
        <PracticeItem key={question.question} item={question} />
      ))}
    </section>
  )
}

function PracticeItem({ item }: { item: Practice }) {
  const [choice, setChoice] = useState('')
  const [feedback, setFeedback] = useState('')
  return (
    <form
      className="form-stack"
      onSubmit={(event) => {
        event.preventDefault()
        if (choice)
          setFeedback(`${choice === item.answer ? 'Correct.' : 'Incorrect.'} ${item.explanation}`)
      }}
    >
      <label className="field">
        {item.question}
        <select
          value={choice}
          onChange={(event) => {
            setChoice(event.target.value)
            setFeedback('')
          }}
        >
          <option value="">Choose an answer</option>
          {item.choices.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <div>
        <Button className="secondary" type="submit" disabled={!choice}>
          Check practice answer
        </Button>
      </div>
      <p role="status">{feedback}</p>
    </form>
  )
}
