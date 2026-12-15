import { expect, it } from 'vitest'
import { checkConstruction } from '../../src/labs/circuits/challenges'
import { expandedLessons } from '../../src/labs/circuits/expanded'
import type { Lesson } from '../../src/labs/circuits/lessons'
import { validateCircuit } from '../../src/labs/circuits/model'
import { starter } from '../../src/labs/circuits/templates'

function check(lesson: Lesson, circuit = lesson.design.circuit) {
  return checkConstruction(circuit, { ...lesson.design, expected: lesson.expected })
}

it.each(Object.entries(expandedLessons))(
  'verifies %s while excluding its solved template from learner completion',
  (_id, lesson) => {
    expect(validateCircuit(lesson.design.circuit)).toBe(true)
    const result = check(lesson)
    expect(result.rows).toHaveLength(2 ** lesson.design.inputs.length)
    expect(result.passed).toBe(true)
    expect(check(lesson, starter(lesson.design, lesson.buildGates)).passed).toBe(false)
  },
)

it('checks all 256 unsigned combinations for a full four-bit ripple', () => {
  const rows = check(expandedLessons['ripple-carry-adder']).rows
  expect(rows).toHaveLength(256)
  for (const row of rows) {
    const a = Number.parseInt(row.inputs.slice(0, 4).join(''), 2)
    const b = Number.parseInt(row.inputs.slice(4).join(''), 2)
    expect(Number.parseInt(row.outputs.slice(0, 4).join(''), 2) + 16 * Number(row.outputs[4])).toBe(
      a + b,
    )
  }
})

it('independently verifies every priority input and the address bit order', () => {
  const priority = check(expandedLessons['priority-encoder']).rows
  expect(priority).toHaveLength(16)
  for (const row of priority) {
    const [d0, d1, d2, d3] = row.inputs
    const winner = d3 ? 3 : d2 ? 2 : d1 ? 1 : d0 ? 0 : -1
    expect(row.outputs[2]).toBe(winner < 0 ? 0 : 1)
    expect(Number(row.outputs[0]) * 2 + Number(row.outputs[1])).toBe(Math.max(0, winner))
  }
  const mux = check(expandedLessons['four-way-multiplexer']).rows
  expect(mux).toHaveLength(64)
  for (const row of mux) {
    expect(row.outputs).toEqual([row.inputs[2 * row.inputs[4]! + row.inputs[5]!]])
  }
  const demux = check(expandedLessons['four-way-demultiplexer']).rows
  for (const row of demux) {
    const [data, high, low] = row.inputs
    expect(row.outputs).toEqual(
      Array.from({ length: 4 }, (_, index) => (index === 2 * high! + low! ? data : 0)),
    )
  }
})
