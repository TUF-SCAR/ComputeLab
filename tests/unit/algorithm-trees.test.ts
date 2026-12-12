import { expect, it } from 'vitest'
import { bstInput, createBst, operateBst } from '../../src/labs/algorithms/tree-engine'
import type { BstState } from '../../src/labs/algorithms/tree-engine'
import { buildMinHeap, operateMinHeap } from '../../src/labs/algorithms/heap-engine'
import { makeFixtures } from './algorithm-fixtures'

function verifyBst(state: BstState, low = -Infinity, high = Infinity, root = state.root) {
  if (root === null) return []
  const node = state.nodes[root]!
  expect(node.value).toBeGreaterThan(low)
  expect(node.value).toBeLessThan(high)
  const left: number[] = verifyBst(state, low, node.value, node.left)
  const right: number[] = verifyBst(state, node.value, high, node.right)
  return [...left, node.value, ...right]
}

it('visits the BST in all four traversal orders and enforces unique keys', () => {
  const state = createBst({ values: [8, 4, 12, 10, 14, 1, 6] })
  for (const [id, order] of [
    ['in-order', [1, 4, 6, 8, 10, 12, 14]],
    ['pre-order', [8, 4, 1, 6, 12, 10, 14]],
    ['post-order', [1, 6, 4, 10, 14, 12, 8]],
    ['level-order', [8, 4, 12, 1, 6, 10, 14]],
  ] as const)
    expect(operateBst(state, { id }).output).toEqual(order)
  expect(operateBst(state, { id: 'find', value: 10 }).output).toBe(10)
  expect(operateBst(state, { id: 'find', value: 9 }).output).toBeUndefined()
  expect(() => operateBst(state, { id: 'insert', value: 10 })).toThrow(/duplicate/i)
  expect(() => createBst({ values: [8, 8] })).toThrow(/distinct/i)
})

it('transplants root successors and reconnects a successor’s right child', () => {
  const seed = createBst({ values: [8, 4, 12, 10, 11, 14] })
  const removal = operateBst(seed, { id: 'remove', value: 8 }).state
  expect(removal.root).toBe(3)
  expect(removal.nodes[2]?.left).toBe(4)
  expect(removal.nodes[3]).toEqual({ id: 3, value: 10, left: 1, right: 2 })
  expect(verifyBst(removal)).toEqual([4, 10, 11, 12, 14])
  expect(verifyBst(seed)).toEqual([4, 8, 10, 11, 12, 14])
  const direct = operateBst(createBst({ values: [5, 2, 7, 8] }), { id: 'remove', value: 5 }).state
  expect(verifyBst(direct)).toEqual([2, 7, 8])
  expect(direct.nodes[direct.root!]?.value).toBe(7)
})

it('maintains BST ordering through leaf, one-child and root deletions and restores shape', () => {
  for (const fixture of makeFixtures().slice(0, 20)) {
    const unique = [...new Set(fixture)]
    let state = createBst({ values: [] })
    for (const key of unique) state = operateBst(state, { id: 'insert', value: key }).state
    const roundTrip = createBst(bstInput(state))
    expect(operateBst(roundTrip, { id: 'level-order' }).output).toEqual(
      operateBst(state, { id: 'level-order' }).output,
    )
    const remaining = new Set(unique)
    for (const key of unique) {
      state = operateBst(state, { id: 'remove', value: key }).state
      remaining.delete(key)
      expect(verifyBst(state)).toEqual([...remaining].sort((a, b) => a - b))
      expect(Object.keys(state.nodes)).toHaveLength(remaining.size)
    }
    expect(state.root).toBeNull()
  }
})

function verifyHeap(items: readonly { value: number }[]) {
  for (let index = 1; index < items.length; index++) {
    expect(items[index]!.value).toBeGreaterThanOrEqual(items[Math.floor((index - 1) / 2)]!.value)
  }
}

it('builds, inserts and extracts min-heap values in independent sorted order', () => {
  for (const input of makeFixtures()) {
    const run = buildMinHeap({ values: input })
    let state = run.state
    verifyHeap(state.items)
    expect(run.steps.at(-1)?.state.structure).toEqual(state)
    if (input.length === 32) {
      expect(() => operateMinHeap(state, { id: 'insert', value: -12 })).toThrow(/32/)
      continue
    }
    const extra = -12
    state = operateMinHeap(state, { id: 'insert', value: extra }).state
    verifyHeap(state.items)
    for (const value of [...input, extra].sort((a, b) => a - b)) {
      expect(operateMinHeap(state, { id: 'peek' }).output).toBe(value)
      const extracted = operateMinHeap(state, { id: 'extract' })
      expect(extracted.output).toBe(value)
      state = extracted.state
      verifyHeap(state.items)
    }
    expect(() => operateMinHeap(state, { id: 'extract' })).toThrow(/empty/i)
  }
})
