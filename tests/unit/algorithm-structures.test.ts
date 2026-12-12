import { expect, it } from 'vitest'
import {
  createLinear,
  linearInput,
  linkedItems,
  operateLinear,
} from '../../src/labs/algorithms/linear-engine'
import { validLinearInput } from '../../src/labs/algorithms/linear-config'
import { makeFixtures } from './algorithm-fixtures'

it('accesses, updates and shifts array positions with immutable intermediate states', () => {
  const seed = createLinear('array', { values: [8, 2, 2] })
  const insertion = operateLinear(seed, { id: 'insert', index: 1, value: 9 })
  expect(insertion.steps.filter((frame) => frame.kind === 'shift')).toHaveLength(2)
  expect(linearInput(insertion.state).values).toEqual([8, 9, 2, 2])
  expect(linearInput(seed).values).toEqual([8, 2, 2])
  const updated = operateLinear(insertion.state, { id: 'set', index: 2, value: -7 }).state
  expect(operateLinear(updated, { id: 'access', index: 2 }).output).toBe(-7)
  expect(operateLinear(updated, { id: 'find', value: 2 }).output).toBe(3)
  expect(linearInput(operateLinear(updated, { id: 'remove', index: 0 }).state).values).toEqual([
    9, -7, 2,
  ])
  expect(() => operateLinear(seed, { id: 'remove', index: 3 })).toThrow(/index/i)
})

it('rewires list head, interior, and tail while preserving reachable node identities', () => {
  const seed = createLinear('singly-linked-list', { values: [8, 2, 8, 3] })
  if (seed.kind !== 'singly-linked-list') throw new Error('Bad fixture')
  const removedHead = operateLinear(seed, { id: 'remove', index: 0 }).state
  const inserted = operateLinear(removedHead, { id: 'insert', index: 1, value: 5 }).state
  const removedTail = operateLinear(inserted, { id: 'remove', index: 3 }).state
  if (removedTail.kind !== 'singly-linked-list') throw new Error('Bad fixture')
  expect(removedTail.head).toBe(1)
  expect(linkedItems(removedTail).map(({ id, next }) => [id, next])).toEqual([
    [1, 4],
    [4, 2],
    [2, null],
  ])
  expect(Object.keys(removedTail.nodes)).toHaveLength(3)
  expect(operateLinear(removedTail, { id: 'traverse' }).output).toEqual([2, 5, 8])
  expect(operateLinear(removedTail, { id: 'find', value: 8 }).output).toBe(2)
  expect(linkedItems(seed).map((node) => node.id)).toEqual([0, 1, 2, 3])
  const single = createLinear('singly-linked-list', { values: [-2] })
  expect(linearInput(operateLinear(single, { id: 'remove', index: 0 }).state).values).toEqual([])
  expect(() =>
    operateLinear(createLinear('singly-linked-list', { values: [] }), { id: 'remove', index: 0 }),
  ).toThrow(/empty/i)
})

it('enforces stack, queue and deque order, available operations and underflow', () => {
  for (const [kind, operation, expected] of [
    ['stack', 'pop', [3, 2, 1]],
    ['queue', 'remove-front', [1, 2, 3]],
    ['deque', 'remove-front', [1, 2, 3]],
    ['deque', 'pop', [3, 2, 1]],
  ] as const) {
    let state = createLinear(kind, { values: [1, 2, 3] })
    for (const value of expected) {
      const result = operateLinear(state, { id: operation })
      expect(result.output).toBe(value)
      state = result.state
    }
    expect(() => operateLinear(state, { id: operation })).toThrow(/empty/i)
  }
  const deque = createLinear('deque', { values: [1] })
  const front = operateLinear(deque, { id: 'add-front', value: -3 }).state
  const added = operateLinear(front, { id: 'push', value: 5 }).state
  expect(linearInput(added).values).toEqual([-3, 1, 5])
  expect(operateLinear(added, { id: 'front' }).output).toBe(-3)
  expect(operateLinear(added, { id: 'peek' }).output).toBe(5)
  expect(linearInput(operateLinear(added, { id: 'reset' }).state).values).toEqual([])
  expect(() => operateLinear(createLinear('queue', { values: [1] }), { id: 'pop' })).toThrow(
    /not available/,
  )
  expect(() =>
    operateLinear(createLinear('stack', { values: Array(32).fill(1) }), { id: 'push', value: 2 }),
  ).toThrow(/32/)
})

it('wraps a circular queue, distinguishes full and empty, and restores physical state', () => {
  const seed = createLinear('circular-queue', { values: [10, 20], capacity: 4, front: 3 })
  const added = operateLinear(seed, { id: 'push', value: 30 })
  expect(added.output).toBe(1)
  const full = operateLinear(added.state, { id: 'push', value: 40 }).state
  expect(() => operateLinear(full, { id: 'push', value: 50 })).toThrow(/full/)
  const removed = operateLinear(full, { id: 'remove-front' })
  expect(removed.output).toBe(10)
  expect(linearInput(removed.state)).toEqual({ values: [20, 30, 40], front: 0, capacity: 4 })
  expect(linearInput(createLinear('circular-queue', linearInput(removed.state)))).toEqual(
    linearInput(removed.state),
  )
  const one = createLinear('circular-queue', { values: [9], capacity: 1, front: 0 })
  const empty = operateLinear(one, { id: 'remove-front' }).state
  expect(() => operateLinear(empty, { id: 'front' })).toThrow(/empty/)
  expect(operateLinear(empty, { id: 'push', value: -1 }).output).toBe(0)
  expect(validLinearInput('circular-queue', { values: [2], front: 4, capacity: 4 })).toBe(false)
})

it('matches an independent FIFO oracle across repeated ring wraps', () => {
  let actual = createLinear('circular-queue', { values: [], front: 2, capacity: 4 })
  const expected: number[] = []
  for (const value of makeFixtures().flat().slice(0, 200)) {
    if (expected.length === 4 || (expected.length && value < 0)) {
      const removal = operateLinear(actual, { id: 'remove-front' })
      expect(removal.output).toBe(expected.shift())
      actual = removal.state
    } else {
      actual = operateLinear(actual, { id: 'push', value }).state
      expected.push(value)
    }
    expect(linearInput(actual).values).toEqual(expected)
  }
})
