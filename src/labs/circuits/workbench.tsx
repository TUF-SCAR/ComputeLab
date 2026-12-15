import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { SaveConfiguration } from '../../learning/experiment-tools'
import type { Learning } from '../../learning/use-learning'
import { Button, Notice, Tabs } from '../../shared/ui'
import type { Json } from '../../supabase/types'
import type { ExperimentDefinition } from '../registry'
import { CircuitBoard } from './board'
import { checkConstruction } from './challenges'
import type { Comparison } from './challenges'
import { evaluate, signalAt, truthTable } from './engine'
import type { Signals, TruthTable } from './engine'
import { Construction, LessonIntro, LessonPractice } from './lesson-tools'
import type { Lesson } from './lessons'
import {
  compileCircuit,
  connect,
  deleteComponent,
  deleteConnection,
  emptyCircuit,
  MAX_COMPONENTS,
  MAX_CONNECTIONS,
  MAX_LABEL,
  MAX_X,
  MAX_Y,
  parts,
  partTypes,
  pinInfo,
  validLabel,
  validateCircuit,
  wireKey,
} from './model'
import type { Circuit, Component, PartType, PinRef } from './model'
import { starter } from './templates'

const MAX_HISTORY = 32

function newComponent(circuit: Circuit, type: PartType): Component {
  const labels = new Set(circuit.components.map((component) => component.label))
  let number = 1
  const label = () =>
    type === 'switch' && number <= 26
      ? String.fromCharCode(64 + number)
      : `${parts[type].title} ${number}`
  while (labels.has(label())) number++
  const slots = Array.from({ length: 108 }, (_, index) => ({
    x: 52 + (index % 9) * 146,
    y: 34 + Math.floor(index / 9) * 86,
  }))
  const point =
    slots.find((slot) =>
      circuit.components.every(
        ({ x, y }) => Math.abs(x - slot.x) >= 120 || Math.abs(y - slot.y) >= 70,
      ),
    ) ?? slots.find((slot) => circuit.components.every(({ x, y }) => x !== slot.x || y !== slot.y))!
  return {
    id: 'part-' + crypto.randomUUID().slice(0, 18),
    type,
    label: label(),
    ...point,
    ...(type === 'switch' ? { value: 0 as const } : {}),
  }
}

export function CircuitEditor({
  experiment,
  restored,
  store,
  instruction,
}: {
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (value: Json) => void
  instruction?: { lesson: Lesson; learning: Learning }
}) {
  const lesson = instruction?.lesson
  const [circuit, setCircuit] = useState<Circuit>(
    validateCircuit(restored) ? restored : (lesson?.design.circuit ?? emptyCircuit),
  )
  const [past, setPast] = useState<Circuit[]>([])
  const [future, setFuture] = useState<Circuit[]>([])
  const [selection, setSelection] = useState<string | null>(null)
  const [selectedWire, setSelectedWire] = useState<string | null>(null)
  const [pending, setPending] = useState<PinRef | null>(null)
  const [moving, setMoving] = useState(false)
  const [table, setTable] = useState<TruthTable>()
  const [error, setError] = useState('')
  const [armed, setArmed] = useState(false)
  const [comparison, setComparison] = useState<Comparison>()
  const [challengeError, setChallengeError] = useState('')
  const graph = useMemo(() => compileCircuit(circuit), [circuit])
  const signals = useMemo(() => evaluate(circuit, graph), [circuit, graph])
  const selected = circuit.components.find(({ id }) => id === selection)
  const componentLabel = (id: string) =>
    circuit.components.find((component) => component.id === id)?.label ?? id
  const wire = circuit.wires.find((item) => wireKey(item) === selectedWire)

  function replace(next: Circuit, preserveTable = false) {
    setCircuit(next)
    if (!preserveTable) {
      setTable(undefined)
      setComparison(undefined)
      setChallengeError('')
    }
    setError('')
    setPending(null)
    setMoving(false)
    store(next)
  }
  function edit(next: Circuit, preserveTable = false) {
    setPast([...past, circuit].slice(-MAX_HISTORY))
    setFuture([])
    replace(next, preserveTable)
    instruction?.learning.interact()
  }
  function undo() {
    const previous = past.at(-1)
    if (!previous) return
    setPast(past.slice(0, -1))
    setFuture([...future, circuit].slice(-MAX_HISTORY))
    replace(previous)
    instruction?.learning.interact()
  }
  function redo() {
    const next = future.at(-1)
    if (!next) return
    setFuture(future.slice(0, -1))
    setPast([...past, circuit].slice(-MAX_HISTORY))
    replace(next)
    instruction?.learning.interact()
  }
  function select(id: string) {
    setSelection(id)
    setSelectedWire(null)
    setMoving(false)
  }
  function chooseWire(key: string) {
    setSelectedWire(key)
    setSelection(null)
    setMoving(false)
  }
  function add(type: PartType) {
    if (circuit.components.length >= MAX_COMPONENTS) return
    const component = newComponent(circuit, type)
    edit({ ...circuit, components: [...circuit.components, component] })
    select(component.id)
  }
  function editComponent(component: Component, preserveTable = false) {
    const old = circuit.components.find(({ id }) => id === component.id)
    if (old && JSON.stringify(old) !== JSON.stringify(component))
      edit(
        {
          ...circuit,
          components: circuit.components.map((item) =>
            item.id === component.id ? component : item,
          ),
        },
        preserveTable,
      )
  }
  function move(point: { x: number; y: number }) {
    if (selected) editComponent({ ...selected, ...point }, true)
    setMoving(false)
  }
  function choosePin(pin: PinRef) {
    const component = circuit.components.find((item) => item.id === pin.component)
    const info = component && pinInfo(component.type, pin.pin)
    if (!component || !info) return
    select(component.id)
    if (!pending) {
      if (info.direction === 'input') {
        setError('Select an output pin first.')
        return
      }
      setPending(pin)
      setError('')
      return
    }
    try {
      edit(connect(circuit, { from: pending, to: pin }))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The wire could not be added.')
    }
  }
  function remove() {
    if (selected) edit(deleteComponent(circuit, selected.id))
    else if (wire) edit(deleteConnection(circuit, wireKey(wire)))
    setSelectedWire(null)
    setSelection(null)
  }
  function generate() {
    try {
      setTable(truthTable(circuit, graph))
      setError('')
    } catch (failure) {
      setTable(undefined)
      setError(failure instanceof Error ? failure.message : 'Could not generate a truth table.')
    }
  }
  function loadLesson(challenge: boolean) {
    if (!lesson) return
    setPast([])
    setFuture([])
    setArmed(challenge)
    setSelection(null)
    setSelectedWire(null)
    replace(challenge ? starter(lesson.design, lesson.buildGates) : lesson.design.circuit)
  }
  function verifyConstruction() {
    if (!lesson || !armed) return
    try {
      setComparison(
        checkConstruction(circuit, {
          inputs: lesson.design.inputs,
          outputs: lesson.design.outputs,
          expected: lesson.expected,
          methods: lesson.methods,
        }),
      )
      setChallengeError('')
      instruction?.learning.interact()
    } catch (failure) {
      setComparison(undefined)
      setChallengeError(failure instanceof Error ? failure.message : 'Could not verify the design.')
    }
  }

  return (
    <div className="circuit-editor form-stack">
      {lesson && <LessonIntro lesson={lesson} load={() => loadLesson(false)} />}
      <section className="card form-stack">
        <h2>Component palette</h2>
        {(['Inputs', 'Gates', 'Outputs'] as const).map((category) => (
          <div className="form-stack" key={category}>
            <h3>{category}</h3>
            <div className="circuit-actions">
              {partTypes
                .filter((type) => parts[type].category === category)
                .map((type) => (
                  <Button
                    key={type}
                    className="secondary"
                    disabled={circuit.components.length >= MAX_COMPONENTS}
                    onClick={() => add(type)}
                  >
                    Add {parts[type].title}
                  </Button>
                ))}
            </div>
          </div>
        ))}
        <p>
          {circuit.components.length} of {MAX_COMPONENTS} components · {circuit.wires.length} of{' '}
          {MAX_CONNECTIONS} wires
        </p>
      </section>
      <CircuitBoard
        circuit={circuit}
        signals={signals}
        selected={selected?.id ?? null}
        selectedWire={selectedWire}
        pending={pending}
        moving={moving}
        pick={select}
        chooseWire={chooseWire}
        choosePin={choosePin}
        move={move}
      />
      <section className="card form-stack">
        <h2>Editor actions</h2>
        <div className="circuit-actions">
          {lesson && (
            <Button className="secondary" onClick={() => loadLesson(armed)}>
              Reset lesson template
            </Button>
          )}
          <Button className="secondary" disabled={!past.length} onClick={undo}>
            Undo
          </Button>
          <Button className="secondary" disabled={!future.length} onClick={redo}>
            Redo
          </Button>
          <Button className="secondary" disabled={!selected && !wire} onClick={remove}>
            Delete selected item
          </Button>
          <Button
            className="secondary"
            disabled={!circuit.components.length}
            onClick={() => edit(emptyCircuit)}
          >
            Clear board
          </Button>
          <Button
            className="secondary"
            disabled={!circuit.components.some((component) => component.value === 1)}
            onClick={() =>
              edit(
                {
                  ...circuit,
                  components: circuit.components.map((component) =>
                    component.type === 'switch' ? { ...component, value: 0 } : component,
                  ),
                },
                true,
              )
            }
          >
            Reset switches
          </Button>
        </div>
        {pending && (
          <div className="circuit-actions">
            <p role="status">
              Wiring from {componentLabel(pending.component)} {pending.pin}. Select an input pin.
            </p>
            <Button
              className="secondary"
              onClick={() => {
                setPending(null)
                setError('')
              }}
            >
              Cancel connection
            </Button>
          </div>
        )}
        {moving && (
          <p role="status">Click an empty point on the board to move {selected?.label}.</p>
        )}
        {error && <Notice error>{error}</Notice>}
        <label className="field">
          Inspect component
          <select value={selected?.id ?? ''} onChange={(event) => select(event.target.value)}>
            <option value="">Choose a component</option>
            {circuit.components.map((component) => (
              <option key={component.id} value={component.id}>
                {component.label} ({parts[component.type].title})
              </option>
            ))}
          </select>
        </label>
        {selected && (
          <Inspector
            key={`${selected.id}:${selected.label}:${selected.x}:${selected.y}`}
            component={selected}
            signals={signals}
            choosePin={choosePin}
            edit={editComponent}
            startMove={() => {
              setMoving(true)
              setPending(null)
            }}
            reportError={setError}
          />
        )}
        {wire && (
          <p>
            Selected wire {componentLabel(wire.from.component)} {wire.from.pin} →{' '}
            {componentLabel(wire.to.component)} {wire.to.pin}. Logic {signalAt(signals, wire.from)}.
          </p>
        )}
        <SaveConfiguration
          experiment={experiment}
          configuration={circuit}
          consent="This uploads the circuit's topology, component labels and settings, and layout. Generated truth tables and transient signal values stay in the browser."
        />
      </section>
      <section className="card min-w-0" aria-label="Circuit data">
        <Tabs
          label="Circuit data"
          tabs={[
            ...(lesson && instruction
              ? [
                  {
                    id: 'challenge',
                    label: 'Construction challenge',
                    content: (
                      <Construction
                        lesson={lesson}
                        learning={instruction.learning}
                        objective={experiment.objectives[0] ?? ''}
                        armed={armed}
                        comparison={comparison}
                        error={challengeError}
                        load={() => loadLesson(true)}
                        check={verifyConstruction}
                      />
                    ),
                  },
                ]
              : []),
            {
              id: 'signals',
              label: 'Signals and connections',
              content: (
                <div className="form-stack">
                  <h2>Signals and connections</h2>
                  <p>
                    0 is low, 1 is high and X is unknown. An unconnected input reads X. The board
                    models logic values only.
                  </p>
                  <div className="circuit-actions">
                    {circuit.components
                      .filter((component) => component.type === 'switch')
                      .map((component) => (
                        <Button
                          key={component.id}
                          className="secondary"
                          aria-pressed={component.value === 1}
                          onClick={() =>
                            editComponent(
                              { ...component, value: component.value === 1 ? 0 : 1 },
                              true,
                            )
                          }
                        >
                          Toggle {component.label} ({component.value})
                        </Button>
                      ))}
                  </div>
                  <ul className="list-rows">
                    {circuit.components
                      .filter((component) => parts[component.type].category === 'Outputs')
                      .map((component) => (
                        <li key={component.id}>
                          <strong>{component.label}</strong>{' '}
                          <span>{outputLabel(component, signals)}</span>
                        </li>
                      ))}
                  </ul>
                  {circuit.wires.length ? (
                    <ul className="list-rows">
                      {circuit.wires.map((item) => (
                        <li key={wireKey(item)}>
                          <Button
                            className="secondary"
                            aria-pressed={selectedWire === wireKey(item)}
                            onClick={() => chooseWire(wireKey(item))}
                          >
                            {componentLabel(item.from.component)} {item.from.pin} →{' '}
                            {componentLabel(item.to.component)} {item.to.pin} (
                            {signalAt(signals, item.from)})
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No wires yet.</p>
                  )}
                </div>
              ),
            },
            {
              id: 'table',
              label: 'Truth table',
              content: (
                <div className="form-stack">
                  <h2>Truth table</h2>
                  <p>
                    Generate all binary combinations for up to eight switches. The active switch
                    combination is marked.
                  </p>
                  <div>
                    <Button onClick={generate}>Generate truth table</Button>
                  </div>
                  {error && <Notice error>{error}</Notice>}
                  {table && <TruthTableView table={table} circuit={circuit} />}
                </div>
              ),
            },
            ...(lesson
              ? [{ id: 'practice', label: 'Practice', content: <LessonPractice lesson={lesson} /> }]
              : []),
          ]}
        />
      </section>
    </div>
  )
}

function outputLabel(component: Component, signals: Signals) {
  const value = signalAt(signals, { component: component.id, pin: 'in' })
  return component.type === 'led'
    ? value === 'X'
      ? 'Unknown (X)'
      : value === 1
        ? 'On (1)'
        : 'Off (0)'
    : `Logic ${value}`
}

function Inspector({
  component,
  signals,
  choosePin,
  edit,
  startMove,
  reportError,
}: {
  component: Component
  signals: Signals
  choosePin: (pin: PinRef) => void
  edit: (component: Component, preserveTable?: boolean) => void
  startMove: () => void
  reportError: (message: string) => void
}) {
  const definition = parts[component.type]
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const label = String(data.get('label') ?? '').trim()
    const x = Number(data.get('x'))
    const y = Number(data.get('y'))
    if (
      !validLabel(label) ||
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      y < 0 ||
      x > MAX_X ||
      y > MAX_Y
    ) {
      reportError('Use a valid label and whole-number coordinates inside the board limits.')
      return
    }
    edit({ ...component, label, x, y }, component.label === label)
  }
  return (
    <section className="form-stack" aria-label="Selected component">
      <h3>
        {component.label} · {definition.title}
      </h3>
      <p>
        {definition.description}
        {definition.category === 'Outputs' && ` ${outputLabel(component, signals)}.`}
      </p>
      <div className="circuit-actions">
        {component.type === 'switch' && (
          <Button
            className="secondary"
            onClick={() => edit({ ...component, value: component.value === 1 ? 0 : 1 }, true)}
          >
            Toggle selected switch ({component.value})
          </Button>
        )}
        {(['input', 'output'] as const).flatMap((direction) =>
          (direction === 'input' ? definition.inputs : definition.outputs).map((pin) => (
            <Button
              key={pin}
              className="secondary circuit-pin-action"
              onClick={() => choosePin({ component: component.id, pin })}
            >
              {component.label} {pin} {direction} (
              {signalAt(signals, { component: component.id, pin })})
            </Button>
          )),
        )}
      </div>
      <form onSubmit={apply} className="circuit-actions">
        <label className="field">
          Label
          <input name="label" defaultValue={component.label} required maxLength={MAX_LABEL} />
        </label>
        <label className="field">
          X position
          <input name="x" defaultValue={component.x} type="number" min={0} max={MAX_X} required />
        </label>
        <label className="field">
          Y position
          <input name="y" defaultValue={component.y} type="number" min={0} max={MAX_Y} required />
        </label>
        <Button className="secondary" type="submit">
          Apply component changes
        </Button>
        <Button className="secondary" onClick={startMove}>
          Move on board
        </Button>
      </form>
    </section>
  )
}

function TruthTableView({ table, circuit }: { table: TruthTable; circuit: Circuit }) {
  const current = new Map(circuit.components.map((component) => [component.id, component.value]))
  function title(component: Component, group: readonly Component[]) {
    return group.some((item) => item.id !== component.id && item.label === component.label)
      ? `${component.label} (${component.id})`
      : component.label
  }
  return (
    <div className="circuit-table" tabIndex={0} role="region" aria-label="Truth table rows">
      <table>
        <caption>{table.rows.length} combinations</caption>
        <thead>
          <tr>
            {table.inputs.map((component) => (
              <th scope="col" key={component.id}>
                {title(component, table.inputs)} input
              </th>
            ))}
            {table.outputs.map((component) => (
              <th scope="col" key={component.id}>
                {title(component, table.outputs)} output
              </th>
            ))}
            <th scope="col">Active</th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => {
            const active = table.inputs.every(
              (component, bit) => current.get(component.id) === row.inputs[bit],
            )
            return (
              <tr key={index} data-current={active}>
                {[...row.inputs, ...row.outputs].map((value, cell) => (
                  <td key={cell}>{value}</td>
                ))}
                <td>{active ? 'Current' : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
