export type Bit = 0 | 1
export type Signal = Bit | 'X'
export const MAX_COMPONENTS = 40
export const MAX_CONNECTIONS = 80
export const MAX_SWITCHES = 8
export const MAX_LABEL = 28
export const MAX_X = 1400
export const MAX_Y = 1040
export const CONFIGURATION_VERSION = 1

function part(
  title: string,
  category: 'Inputs' | 'Gates' | 'Outputs',
  inputs: readonly string[],
  outputs: readonly string[],
  description: string,
) {
  return { title, category, inputs, outputs, description }
}
const binary = ['a', 'b']
const output = ['out']

export const parts = {
  switch: part('Switch', 'Inputs', [], output, 'Select a known logic 0 or 1.'),
  low: part('Logic 0', 'Inputs', [], output, 'Always drives logic 0.'),
  high: part('Logic 1', 'Inputs', [], output, 'Always drives logic 1.'),
  and: part('AND', 'Gates', binary, output, 'Both inputs must be high.'),
  or: part('OR', 'Gates', binary, output, 'At least one input must be high.'),
  not: part('NOT', 'Gates', ['in'], output, 'Inverts a known input. An unknown stays unknown.'),
  nand: part('NAND', 'Gates', binary, output, 'Inverts the AND result.'),
  nor: part('NOR', 'Gates', binary, output, 'Inverts the OR result.'),
  xor: part('XOR', 'Gates', binary, output, 'Two known inputs must differ.'),
  xnor: part('XNOR', 'Gates', binary, output, 'Two known inputs must agree.'),
  led: part('LED', 'Outputs', ['in'], [], 'Displays On, Off or Unknown from the incoming signal.'),
  probe: part('Probe', 'Outputs', ['in'], [], 'Displays the exact logic value of a signal.'),
  output: part('Output pin', 'Outputs', ['in'], [], 'Names a circuit result for the truth table.'),
} as const

export type PartType = keyof typeof parts
export const partTypes = Object.keys(parts) as PartType[]
export type Component = {
  id: string
  type: PartType
  label: string
  x: number
  y: number
  value?: Bit
}
export type PinRef = { component: string; pin: string }
export type Connection = { from: PinRef; to: PinRef }
export type Circuit = {
  version: typeof CONFIGURATION_VERSION
  components: Component[]
  wires: Connection[]
}
export const emptyCircuit: Circuit = { version: CONFIGURATION_VERSION, components: [], wires: [] }

export function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}
export function pinKey(pin: PinRef) {
  return `${pin.component}:${pin.pin}`
}
export function wireKey(wire: Connection) {
  return `${pinKey(wire.from)}→${pinKey(wire.to)}`
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(value)
}
export function isPartType(value: unknown): value is PartType {
  return typeof value === 'string' && Object.hasOwn(parts, value)
}
export function validLabel(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= MAX_LABEL &&
    Array.from(value).every((character) => {
      const code = character.charCodeAt(0)
      return code >= 32 && code !== 127
    })
  )
}
function coordinate(value: unknown, max: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}
function validComponent(value: unknown): value is Component {
  if (
    !isRecord(value) ||
    !validId(value.id) ||
    !isPartType(value.type) ||
    !validLabel(value.label) ||
    !coordinate(value.x, MAX_X) ||
    !coordinate(value.y, MAX_Y)
  )
    return false
  return value.type === 'switch'
    ? Object.keys(value).length === 6 && (value.value === 0 || value.value === 1)
    : Object.keys(value).length === 5 && !Object.hasOwn(value, 'value')
}
function validRef(value: unknown): value is PinRef {
  return (
    isRecord(value) &&
    Object.keys(value).length === 2 &&
    validId(value.component) &&
    validId(value.pin)
  )
}
function validWire(value: unknown): value is Connection {
  return (
    isRecord(value) && Object.keys(value).length === 2 && validRef(value.from) && validRef(value.to)
  )
}

export function pinInfo(type: PartType, name: string) {
  const part = parts[type]
  if (part.inputs.includes(name)) return { name, direction: 'input', width: 1 } as const
  if (part.outputs.includes(name)) return { name, direction: 'output', width: 1 } as const
}

export type Topology = {
  order: string[]
  drivers: ReadonlyMap<string, PinRef>
}

// Compiles only IDs, pin types and directed connections. Values and geometry never enter the graph.
export function compileCircuit(circuit: Circuit): Topology {
  if (circuit.components.length > MAX_COMPONENTS || circuit.wires.length > MAX_CONNECTIONS)
    throw new Error(`Use up to ${MAX_COMPONENTS} components and ${MAX_CONNECTIONS} wires.`)
  const components = new Map(circuit.components.map((component) => [component.id, component]))
  if (components.size !== circuit.components.length)
    throw new Error('Component IDs must be unique.')
  const drivers = new Map<string, PinRef>()
  const outgoing = new Map<string, string[]>()
  const incoming = new Map<string, number>([...components.keys()].map((id) => [id, 0]))
  for (const { from, to } of circuit.wires) {
    const source = components.get(from.component)
    const target = components.get(to.component)
    const sourcePin = source && pinInfo(source.type, from.pin)
    const targetPin = target && pinInfo(target.type, to.pin)
    if (!sourcePin || !targetPin) throw new Error('A wire references a missing component or pin.')
    if (sourcePin.direction !== 'output' || targetPin.direction !== 'input')
      throw new Error('Connect an output pin to an input pin.')
    if (sourcePin.width !== targetPin.width) throw new Error('Both pins must have the same width.')
    if (drivers.has(pinKey(to)))
      throw new Error('That input already has a driver. Remove its wire first.')
    drivers.set(pinKey(to), from)

    const next = outgoing.get(from.component) ?? []
    next.push(to.component)
    outgoing.set(from.component, next)
    incoming.set(to.component, incoming.get(to.component)! + 1)
  }

  const ready = [...incoming]
    .filter(([, count]) => count === 0)
    .map(([id]) => id)
    .sort(compareText)
  const order: string[] = []
  while (ready.length) {
    const id = ready.shift()!
    order.push(id)
    for (const next of outgoing.get(id) ?? []) {
      const remaining = incoming.get(next)! - 1
      incoming.set(next, remaining)
      if (remaining === 0) ready.push(next)
    }
    ready.sort(compareText)
  }
  if (order.length !== components.size)
    throw new Error('That connection creates a combinational cycle. Remove the feedback path.')
  return { order, drivers }
}

export function validateCircuit(value: unknown): value is Circuit {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== 3 ||
    value.version !== CONFIGURATION_VERSION ||
    !Array.isArray(value.components) ||
    value.components.length > MAX_COMPONENTS ||
    !Array.isArray(value.wires) ||
    value.wires.length > MAX_CONNECTIONS ||
    !Array.from(value.components).every(validComponent) ||
    !Array.from(value.wires).every(validWire)
  )
    return false
  try {
    compileCircuit({
      version: CONFIGURATION_VERSION,
      components: value.components,
      wires: value.wires,
    })
    return true
  } catch {
    return false
  }
}

export function connect(circuit: Circuit, connection: Connection): Circuit {
  const next = { ...circuit, wires: [...circuit.wires, connection] }
  compileCircuit(next)
  return next
}
export function deleteComponent(circuit: Circuit, id: string): Circuit {
  return {
    ...circuit,
    components: circuit.components.filter((component) => component.id !== id),
    wires: circuit.wires.filter(({ from, to }) => from.component !== id && to.component !== id),
  }
}
export function deleteConnection(circuit: Circuit, key: string): Circuit {
  return { ...circuit, wires: circuit.wires.filter((wire) => wireKey(wire) !== key) }
}
