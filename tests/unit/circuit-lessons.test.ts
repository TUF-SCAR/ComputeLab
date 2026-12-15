import { expect, it } from 'vitest'
import { checkConstruction } from '../../src/labs/circuits/challenges'
import { gateLessons } from '../../src/labs/circuits/lessons'
import type { Lesson } from '../../src/labs/circuits/lessons'
import { validateCircuit } from '../../src/labs/circuits/model'
import { starter, template } from '../../src/labs/circuits/templates'

function rule(lesson: Lesson) {
  return {
    inputs: lesson.design.inputs,
    outputs: lesson.design.outputs,
    expected: lesson.expected,
    methods: lesson.methods,
  }
}

it.each(Object.entries(gateLessons))(
  'validates solved and incomplete templates for %s',
  (_id, lesson) => {
    expect(validateCircuit(lesson.design.circuit)).toBe(true)
    const result = checkConstruction(lesson.design.circuit, rule(lesson))
    expect(result.rows).toHaveLength(2 ** lesson.design.inputs.length)
    expect(result.passed).toBe(true)
    expect(checkConstruction(starter(lesson.design, lesson.buildGates), rule(lesson)).passed).toBe(
      false,
    )
  },
)

it('accepts a different functionally equivalent construction and verifies both De Morgan pairs', () => {
  const original = gateLessons['and-gate']
  const equivalent = template(['A', 'B'], ({ inputs: [a, b], add }) => [
    ['Y', add('not', 'Invert NAND', add('nand', 'Combine A and B', a!, b!))],
  ])
  expect(checkConstruction(equivalent.circuit, rule(original)).passed).toBe(true)
  const lesson = gateLessons['de-morgan']
  const rows = checkConstruction(lesson.design.circuit, rule(lesson)).rows.map((row) => row.outputs)
  expect(rows).toEqual([
    [1, 1, 1, 1],
    [1, 1, 0, 0],
    [1, 1, 0, 0],
    [0, 0, 0, 0],
  ])
})

it('requires the correct gate family on the active path, even if every value matches', () => {
  const lesson = gateLessons['universal-gates']
  const design = lesson.design.circuit
  const otherGate = {
    id: 'new-not',
    type: 'not' as const,
    label: 'Different inverter',
    x: 190,
    y: 700,
  }
  const replacement = {
    ...design,
    components: [...design.components, otherGate],
    wires: [
      ...design.wires.filter((wire) => wire.to.component !== 'output-0'),
      { from: { component: 'input-0', pin: 'out' }, to: { component: otherGate.id, pin: 'in' } },
      { from: { component: otherGate.id, pin: 'out' }, to: { component: 'output-0', pin: 'in' } },
    ],
  }
  const result = checkConstruction(replacement, rule(lesson))
  expect(result.rows.every((row) => row.matches)).toBe(true)
  expect(result.methods).toBe(false)
  expect(result.passed).toBe(false)
})
