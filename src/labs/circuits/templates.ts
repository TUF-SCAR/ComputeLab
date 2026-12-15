import { emptyCircuit } from './model'
import type { Circuit, Component, PartType } from './model'
import type { Gate } from './engine'

export type Build = {
  inputs: string[]
  add: (type: Gate, label: string, first: string, second?: string) => string
  constant: (value: 0 | 1) => string
}
type NamedResult = readonly [label: string, source: string]

export interface Template {
  circuit: Circuit
  inputs: string[]
  outputs: string[]
}

export function template(
  inputLabels: string[],
  describe: (build: Build) => NamedResult[],
): Template {
  const components: Component[] = inputLabels.map((label, index) => ({
    id: `input-${index}`,
    type: 'switch',
    value: 0,
    label,
    x: 42,
    y: 36 + index * 86,
  }))
  const wires: Circuit['wires'] = []
  const byId = new Map(components.map((component) => [component.id, component]))
  const rows = new Map<number, number>([[42, components.length]])
  const inputs = components.map((component) => component.id)

  function place(type: PartType, label: string, x: number, id: string) {
    const y = 36 + (rows.get(x) ?? 0) * 86
    rows.set(x, (rows.get(x) ?? 0) + 1)
    const component: Component = { id, type, label, x, y }
    components.push(component)
    byId.set(id, component)
    return id
  }

  function connect(from: string, to: string, pin: string) {
    wires.push({ from: { component: from, pin: 'out' }, to: { component: to, pin } })
  }

  const results = describe({
    inputs,
    add(type, label, first, second) {
      const x = Math.max(byId.get(first)!.x, second ? byId.get(second)!.x : 0) + 130
      const id = place(type, label, x, `gate-${components.length}`)
      connect(first, id, type === 'not' ? 'in' : 'a')
      if (second) connect(second, id, 'b')
      return id
    },
    constant(value) {
      return place(
        value === 0 ? 'low' : 'high',
        `Logic ${value}`,
        42,
        `constant-${components.length}`,
      )
    },
  })
  const outputX = Math.max(...components.map((component) => component.x)) + 130
  const outputs = results.map(([label, source], index) => {
    const id = place('output', label, outputX, `output-${index}`)
    connect(source, id, 'in')
    return id
  })
  return { circuit: { ...emptyCircuit, components, wires }, inputs, outputs }
}

export function starter(design: Template, buildGates: boolean): Circuit {
  const anchors = new Set([...design.inputs, ...design.outputs])
  return {
    ...design.circuit,
    components: buildGates
      ? design.circuit.components
          .filter((component) => anchors.has(component.id))
          .map((component) =>
            design.outputs.includes(component.id)
              ? { ...component, x: Math.max(460, component.x) }
              : component,
          )
      : design.circuit.components,
    wires: buildGates
      ? []
      : design.circuit.wires.filter((wire) => !design.outputs.includes(wire.to.component)),
  }
}
