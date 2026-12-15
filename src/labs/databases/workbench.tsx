import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Checkpoint, SaveConfiguration } from '../../learning/experiment-tools'
import { useExperimentLearning } from '../../learning/use-learning'
import { Button, Notice, Tabs } from '../../shared/ui'
import type { Json } from '../../supabase/types'
import type { ExperimentDefinition } from '../registry'
import type { SqlLessonId } from './catalog'
import { sqlLessons } from './lessons'
import { RESULT_ROWS, SEED_VERSION, SQL_BYTES, validConfiguration, validSql } from './protocol'
import type { SchemaTable, TableResult } from './protocol'
import { useSqlWorker } from './use-worker'

export function SqlWorkbench({
  id,
  experiment,
  restored,
  store,
}: {
  id: SqlLessonId
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (configuration: Json) => void
}) {
  const lesson = sqlLessons[id]
  const [sql, setSql] = useState(validConfiguration(restored) ? restored.sql : lesson.sql)
  const { view, busy, request, restart } = useSqlWorker()
  const learning = useExperimentLearning(id, 'databases')
  const tracked = useRef<typeof view.run>(undefined)
  const [inputError, setInputError] = useState('')
  // Each successful SQL execution is one meaningful event, regardless of the number of result rows.
  useEffect(() => {
    if (view.run && view.run !== tracked.current) {
      tracked.current = view.run
      learning.interact()
    }
  }, [view.run, learning])

  function edit(value: string) {
    setSql(value)
    setInputError('')
    store({ seedVersion: SEED_VERSION, sql: value })
  }

  function execute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !view.version) return
    if (!validSql(sql) || !sql.trim()) {
      setInputError('Enter a SQL statement within 8 KiB.')
      return
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const rollback = submitter instanceof HTMLButtonElement && submitter.value === 'rollback'
    request({ kind: 'run', sql, lesson: id, rollback })
  }

  const outcome = view.run?.outcome
  const expected = view.run?.sql === sql && outcome?.checkpoint ? lesson.answer : null

  return (
    <div className="form-stack sql-workbench">
      <details className="card" open>
        <summary>Learn</summary>
        <div className="mt-4 form-stack">
          <p>{lesson.explanation}</p>
          <p>
            <strong>Common mistake</strong> {lesson.mistake}
          </p>
          <p>
            <strong>Try it</strong> Run the worked example, inspect the result, and answer the
            checkpoint in Practice. Change the query to experiment.
          </p>
        </div>
      </details>
      <section className="card form-stack">
        <h2>SQL editor</h2>
        <form className="form-stack" onSubmit={execute}>
          <label className="field">
            SQLite statement
            <textarea
              className="sql-source"
              rows={10}
              maxLength={SQL_BYTES}
              spellCheck={false}
              value={sql}
              onChange={(event) => edit(event.target.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
            />
          </label>
          <p>
            One statement per run, up to 8 KiB. Press Ctrl+Enter or ⌘+Enter to execute. Reset
            restores the fictional seed.
          </p>
          <div className="sql-actions">
            <Button type="submit" disabled={busy || !view.version}>
              Execute SQL
            </Button>
            {id === 'edit-rows' && (
              <Button
                type="submit"
                value="rollback"
                className="secondary"
                disabled={busy || !view.version}
              >
                Try and roll back
              </Button>
            )}
            <Button
              className="secondary"
              disabled={view.status !== 'running'}
              onClick={() => restart('Execution cancelled. The original database was restored.')}
            >
              Stop
            </Button>
            <Button
              className="secondary"
              disabled={busy}
              onClick={() => restart('The original database was restored.')}
            >
              Reset database
            </Button>
            <Button className="secondary" onClick={() => edit(lesson.sql)}>
              Load worked example
            </Button>
          </div>
          {lesson.examples && (
            <label className="field">
              More examples
              <select
                value=""
                onChange={(event) => {
                  const example = lesson.examples?.[Number(event.target.value)]
                  if (event.target.value !== '' && example) edit(example.sql)
                }}
              >
                <option value="">Choose a statement</option>
                {lesson.examples.map((example, index) => (
                  <option value={index} key={example.title}>
                    {example.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </form>
        <p role="status">
          {view.status === 'loading'
            ? 'Starting SQLite…'
            : view.status === 'running'
              ? 'Running SQLite…'
              : view.status === 'completed'
                ? 'SQLite request completed.'
                : view.version
                  ? `SQLite ${view.version} ready.`
                  : ''}
        </p>
        {view.notice && <Notice>{view.notice}</Notice>}
        {(inputError || view.error) && <Notice error>{inputError || view.error}</Notice>}
        <SaveConfiguration
          experiment={experiment}
          configuration={validSql(sql) && sql.trim() ? { seedVersion: SEED_VERSION, sql } : null}
          consent="This uploads the editor’s SQL text and seed version to your account. Database contents and query output stay in the browser."
        />
      </section>
      <section className="card min-w-0" aria-label="SQL workspace views">
        <Tabs
          label="SQL workspace views"
          tabs={[
            {
              id: 'result',
              label: 'Result',
              content: (
                <div className="form-stack">
                  <h2>SQLite result</h2>
                  {outcome ? (
                    <>
                      {view.run?.sql !== sql && <p>Showing the last successful statement.</p>}
                      {outcome.rolledBack && (
                        <p>SQLite rolled back the trial. Tables shows the original values.</p>
                      )}
                      {outcome.affected !== null && <p>Affected rows {outcome.affected}</p>}
                      {outcome.result ? (
                        <Results
                          data={outcome.result}
                          label={outcome.affected !== null ? 'Verified table state' : 'SQLite rows'}
                        />
                      ) : (
                        <p>
                          The statement succeeded. Inspect Tables for the current schema and data.
                        </p>
                      )}
                    </>
                  ) : (
                    <p>Execute a statement to see its result.</p>
                  )}
                </div>
              ),
            },
            {
              id: 'tables',
              label: 'Tables',
              content: (
                <Tables
                  schema={view.schema}
                  inspected={view.inspected}
                  busy={busy}
                  inspect={(table) => request({ kind: 'inspect', table })}
                />
              ),
            },
            {
              id: 'walkthrough',
              label: 'Logical walkthrough',
              content: (
                <div className="form-stack">
                  <h2>Logical walkthrough</h2>
                  <p>
                    These steps use SQLite queries on the current data to explain the worked
                    example. They describe logical transformations.
                  </p>
                  {outcome?.walkthrough.length ? (
                    outcome.walkthrough.map(({ title, result }) => (
                      <Results key={title} data={result} label={title} />
                    ))
                  ) : (
                    <p>
                      A detailed walkthrough is available for selected unchanged worked examples.
                      Custom queries show their SQLite result.
                    </p>
                  )}
                </div>
              ),
            },
            {
              id: 'plan',
              label: 'Query plan',
              content: (
                <div className="form-stack">
                  <h2>SQLite query plan</h2>
                  <p>
                    EXPLAIN QUERY PLAN describes SQLite’s access strategy. SCAN visits a source
                    broadly. SEARCH uses a key or index to locate rows. This is a plan rather than a
                    record of row visits.
                  </p>
                  {outcome?.plan ? (
                    <Results data={outcome.plan} label="EXPLAIN QUERY PLAN output" />
                  ) : (
                    <p>Run a SELECT statement to see a plan when it fits the result budget.</p>
                  )}
                </div>
              ),
            },
            {
              id: 'practice',
              label: 'Practice',
              content: (
                <div className="form-stack">
                  <Checkpoint
                    objective={experiment.objectives[0] ?? ''}
                    prompt={lesson.prompt}
                    expected={expected}
                    onLoad={() => edit(lesson.sql)}
                    learning={learning}
                    loadLabel="Load guided SQL"
                    explanation={lesson.reason}
                  />
                  {expected === null && (
                    <p>Run the worked statement on the original seed to enable this answer.</p>
                  )}
                  <Practice item={lesson.practice} />
                </div>
              ),
            },
          ]}
        />
      </section>
    </div>
  )
}

function Results({ data, label }: { data: TableResult; label: string }) {
  return (
    <section className="form-stack">
      <p>
        {data.truncated
          ? `Showing ${data.rows.length} rows. Result truncated by the ${RESULT_ROWS}-row or output-size limit.`
          : `${data.rows.length} ${data.rows.length === 1 ? 'row' : 'rows'} returned.`}
      </p>
      <div className="sql-table" tabIndex={0} role="region" aria-label={label}>
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              {data.columns.map((name, index) => (
                <th scope="col" key={index}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((value, column) => (
                  <td key={column}>{value === null ? <em>NULL</em> : value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Tables({
  schema,
  inspected,
  inspect,
  busy,
}: {
  schema: SchemaTable[]
  inspected: { name: string; result: TableResult } | undefined
  inspect: (table: string) => void
  busy: boolean
}) {
  return (
    <div className="form-stack">
      <h2>Tables and relationships</h2>
      <p>PK marks a primary key. Foreign keys point from this table to a parent table.</p>
      {schema.map((table) => (
        <section className="card form-stack" key={table.name}>
          <h3>{table.name}</h3>
          <ul>
            {table.columns.map((column) => (
              <li key={column.name}>
                <code>{column.name}</code> {column.type || 'Any type'}
                {column.primaryKey > 0 && ` · PK ${column.primaryKey}`}
                {column.required && ' · NOT NULL'}
              </li>
            ))}
          </ul>
          {table.foreignKeys.map((key, index) => (
            <p key={index}>
              <code>{key.from}</code> →{' '}
              <code>
                {key.table}
                {key.column && `.${key.column}`}
              </code>
            </p>
          ))}
          <div>
            <Button className="secondary" disabled={busy} onClick={() => inspect(table.name)}>
              Browse {table.name}
            </Button>
          </div>
        </section>
      ))}
      {inspected && <Results data={inspected.result} label={`${inspected.name} table rows`} />}
    </div>
  )
}

function Practice({ item }: { item: (typeof sqlLessons)[SqlLessonId]['practice'] }) {
  const [choice, setChoice] = useState('')
  const [submitted, setSubmitted] = useState('')
  return (
    <form
      className="form-stack"
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(choice)
      }}
    >
      <h3>Exam-style practice</h3>
      <label className="field">
        {item.prompt}
        <select
          value={choice}
          onChange={(event) => {
            setChoice(event.target.value)
            setSubmitted('')
          }}
        >
          <option value="">Choose an answer</option>
          {item.options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <div>
        <Button type="submit" className="secondary" disabled={!choice}>
          Check practice answer
        </Button>
      </div>
      <p role="status">
        {submitted &&
          `${submitted === item.answer ? 'Correct.' : 'Incorrect.'} ${item.explanation}`}
      </p>
    </form>
  )
}
