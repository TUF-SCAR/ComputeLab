import { enumerate } from './engine'
import type { Gate, TruthRow, TruthTable } from './engine'
import { compileCircuit, parts } from './model'
import type { Bit, Circuit, Component, Signal } from './model'

export type ChallengeRule = {
  inputs: string[]
  outputs: string[]
  expected: (inputs: readonly Bit[]) => Signal[]
  methods?: (Gate | null)[]
}
export type ComparisonRow = TruthRow & { expected: Signal[]; matches: boolean }
export type Comparison = Omit<TruthTable, 'rows'> & {
  rows: ComparisonRow[]
  passed: boolean
  methods: boolean
}

export function checkConstruction(circuit: Circuit, rule: ChallengeRule): Comparison {
  const byId = new Map(circuit.components.map((component) => [component.id, component]))
  const switches = circuit.components.filter((component) => component.type === 'switch')
  const inputs = rule.inputs
    .map((id) => byId.get(id))
    .filter((component): component is Component => component?.type === 'switch')
  const outputs = rule.outputs
    .map((id) => byId.get(id))
    .filter(
      (component): component is Component =>
        !!component && parts[component.type].category === 'Outputs',
    )
  if (
    switches.length !== rule.inputs.length ||
    inputs.length !== rule.inputs.length ||
    outputs.length !== rule.outputs.length
  )
    throw new Error(
      'Keep the challenge’s named switches and output pins, with no extra switches. Load the challenge again if you removed a required part.',
    )

  const graph = compileCircuit(circuit)
  const table = enumerate(circuit, graph, inputs, outputs)
  const rows = table.rows.map((row) => {
    const expected = rule.expected(row.inputs)
    return {
      ...row,
      expected,
      matches:
        expected.length === row.outputs.length &&
        expected.every((signal, index) => signal === row.outputs[index]),
    }
  })
  const methods = (rule.methods ?? []).every((allowed, index) => {
    if (!allowed) return true
    const pending = [rule.outputs[index]!]
    const seen = new Set<string>()
    let gates = 0
    while (pending.length) {
      const id = pending.pop()!
      if (seen.has(id)) continue
      seen.add(id)
      const component = byId.get(id)!
      if (parts[component.type].category === 'Gates') {
        if (component.type !== allowed) return false
        gates++
      }
      for (const pin of parts[component.type].inputs) {
        const driver = graph.drivers.get(`${id}:${pin}`)
        if (driver) pending.push(driver.component)
      }
    }
    return gates > 0
  })
  return { ...table, rows, methods, passed: rows.every((row) => row.matches) && methods }
}
