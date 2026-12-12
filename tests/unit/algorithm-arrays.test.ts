import { describe, expect, it } from 'vitest'
import { runArray, sortingIds } from '../../src/labs/algorithms/array-engine'
import { arrayEducation } from '../../src/labs/algorithms/education'
import { isSortedFixture, makeFixtures } from './algorithm-fixtures'

const examples = [[], [4], [1, 2, 3], [3, 2, 1], [4, -1, 4, 2, -1], ...makeFixtures()]

describe.each(sortingIds)('%s', (id) => {
  it('sorts against independent numeric ordering, preserving item identity and input', () => {
    for (const values of examples) {
      const original = values.slice()
      const run = runArray(id, { values, target: 0 })
      expect(run.items.map((item) => item.value)).toEqual([...values].sort((a, b) => a - b))
      expect(isSortedFixture(run.items.map((item) => item.value))).toBe(true)
      expect(run.items.map((item) => item.id).sort((a, b) => a - b)).toEqual(
        values.map((_, i) => i),
      )
      expect(run.items.every((item) => original[item.id] === item.value)).toBe(true)
      expect(run.steps[0]?.state.items.map((item) => item.value)).toEqual(original)
      expect(run.steps.at(-1)?.state.items).toEqual(run.items)
      expect(values).toEqual(original)
    }
  })

  it('replays deterministically with exact cumulative counts and valid pseudocode indices', () => {
    const input = { values: [3, 2, 1], target: 0 }
    const run = runArray(id, input)
    expect(run).toEqual(runArray(id, input))
    const counts = { comparisons: 0, swaps: 0, writes: 0 }
    for (const step of run.steps) {
      if (step.kind === 'comparison') counts.comparisons++
      if (step.kind === 'swap') {
        counts.swaps++
        counts.writes += 2
      }
      if (step.kind === 'write') counts.writes++
      expect(step.state.counters).toEqual(counts)
      expect(arrayEducation[id].code[step.line]).toBeDefined()
    }
  })
})

it('preserves equal-item order for stable sorts and exposes selection sort instability', () => {
  const input = { values: [2, 2, 1, 2], target: 0 }
  for (const id of ['bubble-sort', 'insertion-sort', 'merge-sort'] as const) {
    expect(
      runArray(id, input)
        .items.filter((item) => item.value === 2)
        .map((item) => item.id),
    ).toEqual([0, 1, 3])
  }
  expect(
    runArray('selection-sort', { values: [2, 2, 1], target: 0 }).items.map((item) => item.id),
  ).toEqual([2, 1, 0])
})

it('records buffer writes, pivot boundaries and heap contraction independently', () => {
  const input = { values: [3, 2, 1], target: 0 }
  const merge = runArray('merge-sort', input)
  const quick = runArray('quick-sort', input)
  const heap = runArray('heap-sort', input)
  expect(merge.counters).toEqual({ comparisons: 2, swaps: 0, writes: 5 })
  expect(quick.counters).toEqual({ comparisons: 3, swaps: 1, writes: 2 })
  expect(heap.counters).toEqual({ comparisons: 3, swaps: 3, writes: 6 })
  expect(merge.steps.find((step) => step.state.view.merge)?.state.view.merge?.left).toEqual([
    { id: 0, value: 3 },
  ])
  expect(
    quick.steps.filter((step) => step.kind === 'selection').map((step) => step.state.active[0]),
  ).toEqual([0, 2])
  expect(
    heap.steps.filter((step) => step.kind === 'bounds').map((step) => step.state.view.heapSize),
  ).toEqual([2, 1])
  const largest = Array.from({ length: 32 }, (_, i) => i)
  const worst = runArray('quick-sort', { values: largest, target: 0 })
  expect(worst.counters.comparisons).toBe(496)
  expect(worst.steps.length).toBeLessThan(5000)
})

it('counts exact operations on three reverse-sorted values', () => {
  const input = { values: [3, 2, 1], target: 0 }
  expect(runArray('bubble-sort', input).counters).toEqual({ comparisons: 3, swaps: 3, writes: 6 })
  expect(runArray('selection-sort', input).counters).toEqual({
    comparisons: 3,
    swaps: 1,
    writes: 2,
  })
  expect(runArray('insertion-sort', input).counters).toEqual({
    comparisons: 3,
    swaps: 0,
    writes: 5,
  })
  expect(runArray('bubble-sort', { values: [1, 2, 3], target: 0 }).counters.comparisons).toBe(2)
})

it('finds the first match independently across sorted and unsorted cases', () => {
  for (const values of examples) {
    const sorted = [...values].sort((a, b) => a - b)
    for (const target of [-999, ...values.slice(0, 6), 999]) {
      const linear = runArray('linear-search', { values, target })
      const binary = runArray('binary-search', { values: sorted, target })
      const expectedLinear = values.indexOf(target)
      const expectedBinary = sorted.indexOf(target)
      expect(linear.found).toBe(expectedLinear === -1 ? null : expectedLinear)
      expect(binary.found).toBe(expectedBinary === -1 ? null : expectedBinary)
      expect(linear.counters.comparisons).toBe(
        expectedLinear === -1 ? values.length : expectedLinear + 1,
      )
      expect(binary.counters.comparisons).toBeLessThanOrEqual(
        Math.ceil(Math.log2(sorted.length + 1)),
      )
    }
  }
})

it('exposes correct binary range reductions and rejects invalid or limited execution', () => {
  const input = { values: [-4, 1, 1, 4], target: 1 }
  const run = runArray('binary-search', input)
  expect(run.steps.filter((s) => s.kind === 'comparison').map((s) => s.state.range)).toEqual([
    [0, 3],
    [0, 0],
  ])
  expect(run.counters.comparisons).toBe(2)
  expect(() => runArray('binary-search', { values: [1, -2], target: 1 })).toThrow(/sorted/)
  expect(() =>
    runArray('bubble-sort', { values: Array.from({ length: 33 }, () => 0), target: 0 }),
  ).toThrow(/invalid/)
  expect(() => runArray('bubble-sort', { values: [3, 2, 1], target: 0 }, 2)).toThrow(/trace frames/)
})
