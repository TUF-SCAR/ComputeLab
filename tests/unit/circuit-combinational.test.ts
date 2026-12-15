import { expect, it } from 'vitest'
import { checkConstruction } from '../../src/labs/circuits/challenges'
import { combinationalLessons } from '../../src/labs/circuits/combinational'
import type { Lesson } from '../../src/labs/circuits/lessons'
import { validateCircuit } from '../../src/labs/circuits/model'
import { starter } from '../../src/labs/circuits/templates'

function check(lesson: Lesson, circuit = lesson.design.circuit) {
  return checkConstruction(circuit, { ...lesson.design, expected: lesson.expected })
}

it.each(Object.entries(combinationalLessons))(
  'exhaustively verifies the %s circuit and its unfinished starter',
  (_id, lesson) => {
    expect(validateCircuit(lesson.design.circuit)).toBe(true)
    expect(check(lesson).rows).toHaveLength(2 ** lesson.design.inputs.length)
    expect(check(lesson).passed).toBe(true)
    expect(check(lesson, starter(lesson.design, lesson.buildGates)).passed).toBe(false)
  },
)

it('matches the independent arithmetic identities for every full and half adder and subtractor row', () => {
  for (const lesson of [combinationalLessons['half-adder'], combinationalLessons['full-adder']]) {
    for (const {
      inputs: [a, b, carry],
      outputs: [sum, carryOut],
    } of check(lesson).rows) {
      expect(2 * Number(carryOut) + Number(sum)).toBe(a! + b! + (carry ?? 0))
    }
  }
  for (const lesson of [
    combinationalLessons['half-subtractor'],
    combinationalLessons['full-subtractor'],
  ]) {
    for (const {
      inputs: [a, b, borrow],
      outputs: [difference, borrowOut],
    } of check(lesson).rows) {
      expect(Number(difference) - 2 * Number(borrowOut)).toBe(a! - b! - (borrow ?? 0))
    }
  }
})

it('matches literal expected rows for routing, decoding and one-bit comparison', () => {
  const rows = (lesson: Lesson) => check(lesson).rows.map((row) => row.outputs)
  expect(rows(combinationalLessons.multiplexer)).toEqual([[0], [0], [0], [1], [1], [0], [1], [1]])
  expect(rows(combinationalLessons.demultiplexer)).toEqual([
    [0, 0],
    [0, 0],
    [1, 0],
    [0, 1],
  ])
  expect(rows(combinationalLessons.decoder)).toEqual([
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ])
  expect(rows(combinationalLessons.comparator)).toEqual([
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ])
})

it('rejects every non-one-hot basic encoder combination through the validity output', () => {
  const codes = new Map<string, number[]>([
    ['0001', [1, 1, 1]],
    ['0010', [1, 0, 1]],
    ['0100', [0, 1, 1]],
    ['1000', [0, 0, 1]],
  ])
  for (const row of check(combinationalLessons.encoder).rows) {
    expect(row.outputs).toEqual(codes.get(row.inputs.join('')) ?? [0, 0, 0])
  }
})
