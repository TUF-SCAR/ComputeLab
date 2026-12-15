import { expect, it } from 'vitest'
import { evaluate, gateValue, signalAt, truthTable } from '../../src/labs/circuits/engine'
import type { Gate } from '../../src/labs/circuits/engine'
import {
  compileCircuit,
  connect,
  deleteComponent,
  deleteConnection,
  emptyCircuit,
  validateCircuit,
  wireKey,
} from '../../src/labs/circuits/model'
import type {
  Circuit,
  Component,
  Connection,
  PartType,
  Signal,
} from '../../src/labs/circuits/model'

const fixture = (id: string, type: PartType, label = id): Component => ({
  id,
  label,
  type,
  x: 50,
  y: 50,
  ...(type === 'switch' ? { value: 0 as const } : {}),
})
const wire = (from: string, to: string, pin: string): Connection => ({
  from: { component: from, pin: 'out' },
  to: { component: to, pin },
})

it('matches every binary and unknown gate case against independent fixtures', () => {
  const states: Signal[] = [0, 1, 'X']
  const expected: Record<Exclude<Gate, 'not'>, Signal[][]> = {
    and: [
      [0, 0, 0],
      [0, 1, 'X'],
      [0, 'X', 'X'],
    ],
    or: [
      [0, 1, 'X'],
      [1, 1, 1],
      ['X', 1, 'X'],
    ],
    nand: [
      [1, 1, 1],
      [1, 0, 'X'],
      [1, 'X', 'X'],
    ],
    nor: [
      [1, 0, 'X'],
      [0, 0, 0],
      ['X', 0, 'X'],
    ],
    xor: [
      [0, 1, 'X'],
      [1, 0, 'X'],
      ['X', 'X', 'X'],
    ],
    xnor: [
      [1, 0, 'X'],
      [0, 1, 'X'],
      ['X', 'X', 'X'],
    ],
  }
  for (const [gate, rows] of Object.entries(expected)) {
    expect(states.map((a) => states.map((b) => gateValue(gate as Gate, a, b)))).toEqual(rows)
  }
  expect(states.map((value) => gateValue('not', value))).toEqual([1, 0, 'X'])
})

it('propagates fan-out, dominance, and undriven values independently of geometry and insertion order', () => {
  const circuit: Circuit = {
    ...emptyCircuit,
    components: [
      fixture('source', 'low'),
      fixture('gate', 'and'),
      fixture('lamp', 'led'),
      fixture('probe', 'probe'),
    ],
    wires: [wire('source', 'gate', 'a'), wire('gate', 'lamp', 'in'), wire('gate', 'probe', 'in')],
  }
  const moved = {
    ...circuit,
    components: circuit.components
      .slice()
      .reverse()
      .map((component, index) => ({ ...component, y: 200 + index * 70 })),
    wires: circuit.wires.slice().reverse(),
  }
  expect([...evaluate(moved)]).toEqual([...evaluate(circuit)])
  const values = evaluate(circuit)
  expect(signalAt(values, { component: 'gate', pin: 'b' })).toBe('X')
  expect(signalAt(values, { component: 'lamp', pin: 'in' })).toBe(0)
  expect(signalAt(values, { component: 'probe', pin: 'in' })).toBe(0)
  const undriven = deleteComponent(circuit, 'source')
  expect(signalAt(evaluate(undriven), { component: 'lamp', pin: 'in' })).toBe('X')
  expect(deleteComponent(circuit, 'gate').wires).toEqual([])
  expect(deleteConnection(circuit, wireKey(circuit.wires[1]!)).wires).toHaveLength(2)
})

it('rejects incompatible pins, overlapping drivers and cycles without mutating the prior graph', () => {
  const circuit: Circuit = {
    ...emptyCircuit,
    components: [
      fixture('source', 'high'),
      fixture('a', 'not'),
      fixture('b', 'not'),
      fixture('target', 'output'),
    ],
    wires: [wire('a', 'b', 'in'), wire('b', 'target', 'in')],
  }
  expect(() => connect(circuit, wire('b', 'a', 'in'))).toThrow(/cycle/)
  expect(() => connect(circuit, wire('source', 'b', 'in'))).toThrow(/already has a driver/)
  expect(() => connect(circuit, wire('source', 'target', 'out'))).toThrow(/missing.*pin/)
  expect(() => connect(circuit, wire('source', 'b', 'out'))).toThrow(/output pin to an input pin/)
  expect(() =>
    connect(circuit, { from: { component: 'a', pin: 'in' }, to: { component: 'b', pin: 'in' } }),
  ).toThrow(/output pin to an input pin/)
  expect(circuit.wires).toHaveLength(2)
  expect(compileCircuit(connect(circuit, wire('source', 'a', 'in'))).order).toEqual([
    'source',
    'a',
    'b',
    'target',
  ])
})

it('enumerates sorted switches without altering input values and refuses incomplete enumeration', () => {
  const circuit: Circuit = {
    ...emptyCircuit,
    components: [
      fixture('b', 'switch', 'B'),
      { ...fixture('a', 'switch', 'A'), value: 1 },
      fixture('output', 'output'),
    ],
    wires: [wire('b', 'output', 'in')],
  }
  const table = truthTable(circuit)
  expect(table.inputs.map((component) => component.id)).toEqual(['a', 'b'])
  expect(table.rows).toEqual([
    { inputs: [0, 0], outputs: [0] },
    { inputs: [0, 1], outputs: [1] },
    { inputs: [1, 0], outputs: [0] },
    { inputs: [1, 1], outputs: [1] },
  ])
  expect(circuit.components[1]?.value).toBe(1)
  expect(truthTable({ ...circuit, wires: [] }).rows.at(0)?.outputs).toEqual(['X'])
  const switches = Array.from({ length: 9 }, (_, index) => fixture('s' + index, 'switch'))
  expect(() =>
    truthTable({ ...circuit, components: [...switches, fixture('lamp', 'led')], wires: [] }),
  ).toThrow(/eight|8 switches/)
})

it('round-trips valid configurations and rejects out-of-bounds or broken restores', () => {
  const circuit = {
    ...emptyCircuit,
    components: [fixture('a', 'switch'), fixture('lamp', 'led')],
    wires: [wire('a', 'lamp', 'in')],
  }
  const restored: unknown = JSON.parse(JSON.stringify(circuit))
  expect(validateCircuit(restored)).toBe(true)
  expect(restored).toEqual(circuit)
  expect(validateCircuit({ ...circuit, version: 2 })).toBe(false)
  expect(validateCircuit({ ...circuit, components: [{ ...circuit.components[0], x: -1 }] })).toBe(
    false,
  )
  expect(validateCircuit({ ...circuit, components: [{ ...circuit.components[0], y: NaN }] })).toBe(
    false,
  )
  expect(
    validateCircuit({ ...circuit, components: [{ ...circuit.components[0], type: 'unknown' }] }),
  ).toBe(false)
  expect(
    validateCircuit({ ...circuit, components: [circuit.components[0], circuit.components[0]] }),
  ).toBe(false)
  expect(validateCircuit({ ...circuit, wires: [wire('a', 'missing', 'in')] })).toBe(false)
  expect(validateCircuit({ ...circuit, wires: Array(81).fill(circuit.wires[0]) })).toBe(false)
  expect(validateCircuit({ ...circuit, components: Array(41).fill(circuit.components[0]) })).toBe(
    false,
  )
})
