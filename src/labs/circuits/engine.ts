import { compareText, compileCircuit, MAX_SWITCHES, parts, pinKey } from './model'
import type { Bit, Circuit, Component, PinRef, Signal, Topology } from './model'

export type Gate = 'and' | 'or' | 'not' | 'nand' | 'nor' | 'xor' | 'xnor'

function invert(value: Signal): Signal {
  return value === 'X' ? 'X' : value === 0 ? 1 : 0
}

export function gateValue(gate: Gate, a: Signal, b: Signal = 'X'): Signal {
  if (gate === 'not') return invert(a)
  if (gate === 'and' || gate === 'nand') {
    const result = a === 0 || b === 0 ? 0 : a === 1 && b === 1 ? 1 : 'X'
    return gate === 'nand' ? invert(result) : result
  }
  if (gate === 'or' || gate === 'nor') {
    const result = a === 1 || b === 1 ? 1 : a === 0 && b === 0 ? 0 : 'X'
    return gate === 'nor' ? invert(result) : result
  }
  const result = a === 'X' || b === 'X' ? 'X' : a === b ? 0 : 1
  return gate === 'xnor' ? invert(result) : result
}

export type Signals = ReadonlyMap<string, Signal>
export function signalAt(signals: Signals, ref: PinRef): Signal {
  return signals.get(pinKey(ref)) ?? 'X'
}

export function evaluate(
  circuit: Circuit,
  graph = compileCircuit(circuit),
  values?: ReadonlyMap<string, Bit>,
): Signals {
  const byId = new Map(circuit.components.map((component) => [component.id, component]))
  const signals = new Map<string, Signal>()
  for (const id of graph.order) {
    const component = byId.get(id)!
    const definition = parts[component.type]
    for (const pin of definition.inputs) {
      const key = pinKey({ component: id, pin })
      const source = graph.drivers.get(key)
      signals.set(key, source ? signalAt(signals, source) : 'X')
    }
    const read = (pin: string) => signalAt(signals, { component: id, pin })
    let result: Signal
    switch (component.type) {
      case 'switch':
        result = values?.get(id) ?? component.value ?? 0
        break
      case 'low':
        result = 0
        break
      case 'high':
        result = 1
        break
      case 'led':
      case 'probe':
      case 'output':
        continue
      case 'not':
        result = gateValue('not', read('in'))
        break
      default:
        result = gateValue(component.type, read('a'), read('b'))
    }
    signals.set(pinKey({ component: id, pin: 'out' }), result)
  }
  return signals
}

export type TruthRow = { inputs: Bit[]; outputs: Signal[] }
export type TruthTable = {
  inputs: readonly Component[]
  outputs: readonly Component[]
  rows: TruthRow[]
}

export function truthTable(
  circuit: Circuit,
  graph: Topology = compileCircuit(circuit),
): TruthTable {
  const order = (first: Component, second: Component) =>
    compareText(first.label, second.label) || compareText(first.id, second.id)
  const inputs = circuit.components.filter((component) => component.type === 'switch').sort(order)
  const outputs = circuit.components
    .filter((component) => parts[component.type].category === 'Outputs')
    .sort(order)
  return enumerate(circuit, graph, inputs, outputs)
}

// The first displayed switch is the most significant bit in the row index.
export function enumerate(
  circuit: Circuit,
  graph: Topology,
  inputs: readonly Component[],
  outputs: readonly Component[],
): TruthTable {
  if (inputs.length > MAX_SWITCHES)
    throw new Error(`Exhaustive truth tables support at most ${MAX_SWITCHES} switches.`)
  if (!outputs.length) throw new Error('Add an LED, probe or output pin to generate a truth table.')
  const rows: TruthRow[] = []
  for (let combination = 0; combination < 2 ** inputs.length; combination++) {
    const bits = inputs.map((_, index) => ((combination >> (inputs.length - index - 1)) & 1) as Bit)
    const assignments = new Map(inputs.map(({ id }, index) => [id, bits[index]!]))
    const signals = evaluate(circuit, graph, assignments)
    rows.push({
      inputs: bits,
      outputs: outputs.map(({ id }) => signalAt(signals, { component: id, pin: 'in' })),
    })
  }
  return { inputs, outputs, rows }
}
