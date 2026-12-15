import { useId, useState } from 'react'
import { Button, Tabs } from '../../shared/ui'
import type { ArrayExperimentId } from './array-engine'
import { arrayExamples } from './array-examples'
import { arrayStudy } from './array-study'
import { arrayEducation } from './education'

export function ArrayLesson({ id }: { id: ArrayExperimentId }) {
  const lesson = arrayEducation[id]
  const study = arrayStudy[id]
  return (
    <section className="card form-stack min-w-0" aria-label="Study and revision">
      <Tabs
        label="Study and revision"
        tabs={[
          {
            id: 'learn',
            label: 'Learn',
            content: (
              <div className="form-stack">
                <h2>Learn the algorithm</h2>
                <p>{lesson.detail}</p>
                <dl className="form-stack">
                  <div>
                    <dt>
                      <strong>Before you start</strong>
                    </dt>
                    <dd>{study.prerequisites}</dd>
                  </div>
                  <div>
                    <dt>
                      <strong>Worked example</strong>
                    </dt>
                    <dd>{study.example}</dd>
                  </div>
                  <div>
                    <dt>
                      <strong>Why it works</strong>
                    </dt>
                    <dd>{study.reasoning}</dd>
                  </div>
                  <div>
                    <dt>
                      <strong>Properties</strong>
                    </dt>
                    <dd>{lesson.properties}</dd>
                  </div>
                  <div>
                    <dt>
                      <strong>Common mistake</strong>
                    </dt>
                    <dd>{study.mistake}</dd>
                  </div>
                  <div>
                    <dt>
                      <strong>Time and auxiliary space</strong>
                    </dt>
                    <dd>{lesson.complexity}</dd>
                  </div>
                </dl>
                <p>
                  Auxiliary space counts memory the algorithm uses beyond the input. The visualizer
                  also stores trace snapshots.
                </p>
              </div>
            ),
          },
          { id: 'implementation', label: 'Implementation', content: <Implementation id={id} /> },
          {
            id: 'practice',
            label: 'Practice',
            content: (
              <div className="form-stack">
                <h2>Exam-style practice</h2>
                <p>
                  Use these original questions to revise. They are separate from the guided
                  completion checkpoint.
                </p>
                {study.questions.map((item) => (
                  <PracticeQuestion key={item.prompt} question={item} />
                ))}
              </div>
            ),
          },
        ]}
      />
    </section>
  )
}

function Implementation({ id }: { id: ArrayExperimentId }) {
  const [language, setLanguage] = useState<'c' | 'python'>('c')
  const example = arrayExamples[id]
  const searching = id === 'linear-search' || id === 'binary-search'
  return (
    <div className="form-stack">
      <h2>Example implementation</h2>
      <p>
        Study or copy this example to run separately. The visualization uses its TypeScript engine.
      </p>
      {searching ? (
        <p>
          The search returns a zero-based index or −1 for a missing value.
          {id === 'binary-search' &&
            ' On unsorted input C returns −2 and Python raises ValueError.'}
        </p>
      ) : (
        <p>
          The function sorts the supplied array or list in ascending order. In C, pass the array and
          its element count.
        </p>
      )}
      <label className="field">
        Language
        <select
          value={language}
          onChange={(event) => setLanguage(event.target.value === 'c' ? 'c' : 'python')}
        >
          <option value="c">C</option>
          <option value="python">Python</option>
        </select>
      </label>
      <CodeExample
        key={language}
        code={example[language]}
        language={language === 'c' ? 'C' : 'Python'}
      />
      <p>
        Expected output <code>{example.output}</code>
      </p>
    </div>
  )
}

function CodeExample({ code, language }: { code: string; language: string }) {
  const [message, setMessage] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setMessage(`${language} code copied.`)
    } catch {
      setMessage('Select the code and copy it manually.')
    }
  }

  return (
    <>
      <div className="lab-actions">
        <Button className="secondary" onClick={() => void copy()}>
          Copy code
        </Button>
        <span role="status">{message}</span>
      </div>
      <pre className="lab-example-code" tabIndex={0} aria-label={`${language} example code`}>
        <code>{code}</code>
      </pre>
    </>
  )
}

type PracticeItem = (typeof arrayStudy)[ArrayExperimentId]['questions'][number]

function PracticeQuestion({ question }: { question: PracticeItem }) {
  const group = useId()
  const [choice, setChoice] = useState<number>()
  const [submitted, setSubmitted] = useState<number>()

  return (
    <form
      className="form-stack"
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(choice)
      }}
    >
      <fieldset className="card form-stack">
        <legend>{question.prompt}</legend>
        {question.choices.map((option, index) => (
          <label className="lab-checkbox" key={option}>
            <input
              type="radio"
              name={group}
              checked={choice === index}
              onChange={() => {
                setChoice(index)
                setSubmitted(undefined)
              }}
            />
            {option}
          </label>
        ))}
        <div>
          <Button type="submit" className="secondary" disabled={choice === undefined}>
            Check practice answer
          </Button>
        </div>
        <p role="status">
          {submitted !== undefined && (
            <>
              <strong>{submitted === question.correct ? 'Correct.' : 'Incorrect.'}</strong>{' '}
              {question.explanation}
            </>
          )}
        </p>
      </fieldset>
    </form>
  )
}
