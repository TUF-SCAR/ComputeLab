import { ascending, validArrayInput } from './inputs'
import type { ArrayInput } from './inputs'
import { traceRecorder } from './trace'
import { expandedSortIds, runExpandedSort } from './expanded-sorts'
import type { Range, SortView } from './expanded-sorts'

export const sortingIds = [
  'bubble-sort',
  'selection-sort',
  'insertion-sort',
  ...expandedSortIds,
] as const
export const searchIds = ['linear-search', 'binary-search'] as const
export type SortId = (typeof sortingIds)[number]
export type SearchId = (typeof searchIds)[number]
export type ArrayExperimentId = SortId | SearchId
export type Item = Readonly<{ id: number; value: number }>
export type Counters = { comparisons: number; swaps: number; writes: number }
type Kind =
  | 'initial'
  | 'comparison'
  | 'swap'
  | 'write'
  | 'selection'
  | 'bounds'
  | 'call'
  | 'return'
  | 'complete'
export type ArrayState = {
  items: readonly Item[]
  active: readonly number[]
  counters: Readonly<Counters>
  settled: readonly number[]
  range: Range | null
  phase: string
  found: number | null
  view: SortView
}

export function isSearching(id: ArrayExperimentId): id is SearchId {
  return id === 'linear-search' || id === 'binary-search'
}

export function isArrayExperiment(id: string): id is ArrayExperimentId {
  return [...sortingIds, ...searchIds].some((entry) => entry === id)
}

export function runArray(id: ArrayExperimentId, input: ArrayInput, maxEvents?: number) {
  if (!validArrayInput(input)) throw new Error('The array configuration is invalid.')
  if (id === 'binary-search' && !ascending(input.values)) {
    throw new Error(
      'Binary Search needs values sorted in ascending order. Adjust the input and try again.',
    )
  }
  const items = input.values.map((value, id) => ({ value, id }))
  const counters: Counters = { comparisons: 0, swaps: 0, writes: 0 }
  const settled = new Set<number>()
  let active: number[] = []
  let range: Range | null = null
  let phase = 'Initial input'
  let found: number | null = null
  let view: SortView = {}
  const { steps, emit } = traceRecorder<ArrayState, Kind>(
    () => ({
      items: items.slice(),
      counters: { ...counters },
      settled: [...settled],
      active: active.slice(),
      range,
      phase,
      found,
      view,
    }),
    maxEvents,
  )
  const read = (index: number) => items[index]!
  function mark(kind: Kind, line: number, details: string, indices: number[] = []) {
    active = indices
    emit(kind, line, details)
  }
  function compare(a: Item, b: Item | number, line: number, indices: number[]) {
    const value = typeof b === 'number' ? b : b.value
    counters.comparisons++
    mark('comparison', line, `Compare ${a.value} with ${value}.`, indices)
    return a.value - value
  }
  function swap(a: number, b: number, line: number) {
    const left = read(a)
    const right = read(b)
    items[a] = right
    items[b] = left
    counters.swaps++
    counters.writes += 2
    mark('swap', line, `Exchange ${left.value} and ${right.value} at indices ${a} and ${b}.`, [
      a,
      b,
    ])
  }
  function write(index: number, item: Item, line: number, details: string) {
    items[index] = item
    counters.writes++
    mark('write', line, details, [index])
  }

  mark(
    'initial',
    0,
    isSearching(id)
      ? `Look for ${input.target} in the input array.`
      : 'Start with the original array.',
  )
  let finalLine = 0
  switch (id) {
    case 'bubble-sort': {
      finalLine = 5
      for (let end = items.length - 1; end > 0; end--) {
        phase = `Pass through indices 0–${end}`
        range = [0, end]
        mark('bounds', 1, `Move the largest remaining value to index ${end}.`)
        let changed = false
        for (let i = 0; i < end; i++) {
          if (compare(read(i), read(i + 1), 2, [i, i + 1]) > 0) {
            swap(i, i + 1, 3)
            changed = true
          }
        }
        settled.add(end)
        if (!changed) for (let i = 0; i <= end; i++) settled.add(i)
        mark(
          'selection',
          4,
          changed ? `Index ${end} is final.` : 'The pass made no exchanges. All values are sorted.',
        )
        if (!changed) break
      }
      break
    }
    case 'selection-sort': {
      finalLine = 6
      for (let start = 0; start < items.length - 1; start++) {
        phase = `Select a minimum for index ${start}`
        range = [start, items.length - 1]
        let min = start
        mark('selection', 1, `Start with ${read(min).value} as the candidate minimum.`, [min])
        for (let i = start + 1; i < items.length; i++) {
          if (compare(read(i), read(min), 2, [i, min]) < 0) {
            min = i
            mark('selection', 3, `Index ${min} becomes the new minimum candidate.`, [min])
          }
        }
        if (min !== start) swap(start, min, 4)
        settled.add(start)
        mark('selection', 5, `Index ${start} is now final.`, [start])
      }
      break
    }
    case 'insertion-sort': {
      finalLine = 6
      if (items.length) settled.add(0)
      for (let i = 1; i < items.length; i++) {
        phase = `Insert the value from index ${i} into the sorted prefix`
        range = [0, i]
        const key = read(i)
        let hole = i
        view = { held: { item: key, position: hole } }
        mark(
          'selection',
          1,
          `Hold ${key.value} from input item #${key.id + 1} while shifting larger values.`,
          [i],
        )
        while (hole > 0 && compare(read(hole - 1), key, 2, [hole - 1, hole]) > 0) {
          view = { held: { item: key, position: hole - 1 } }
          write(
            hole,
            read(hole - 1),
            3,
            `Shift ${read(hole - 1).value} right. The open position moves left.`,
          )
          hole--
        }
        view = {}
        if (hole !== i) write(hole, key, 4, `Insert the held value at index ${hole}.`)
        settled.add(i)
        mark('selection', 5, `Indices 0–${i} now form a sorted prefix.`)
      }
      break
    }
    case 'linear-search': {
      finalLine = 4
      phase = 'Scan left to right'
      for (let i = 0; i < items.length; i++) {
        range = [i, items.length - 1]
        if (compare(read(i), input.target, 1, [i]) === 0) {
          found = i
          break
        }
        settled.add(i)
        mark('bounds', 3, `Index ${i} does not match. Continue right.`, [i])
      }
      break
    }
    case 'binary-search': {
      finalLine = 6
      phase = 'Narrow the inclusive search range'
      let left = 0
      let right = items.length - 1
      while (left <= right) {
        range = [left, right]
        const mid = left + Math.floor((right - left) / 2)
        const order = compare(read(mid), input.target, 1, [mid])
        if (order < 0) {
          left = mid + 1
          range = left <= right ? [left, right] : null
          mark('bounds', 2, `Discard indices through ${mid}. Their values are smaller.`, [mid])
        } else {
          if (order === 0) {
            found = mid
            mark(
              'selection',
              3,
              `Index ${mid} matches. Keep looking left for an earlier occurrence.`,
              [mid],
            )
          }
          right = mid - 1
          range = left <= right ? [left, right] : null
          mark('bounds', 4, `Only indices before ${mid} can improve the result.`, [mid])
        }
      }
      break
    }
    case 'merge-sort':
    case 'quick-sort':
    case 'heap-sort':
      finalLine = runExpandedSort(id, items.length, {
        read,
        compare,
        swap,
        write,
        mark,
        focus(nextPhase, nextRange, nextView) {
          phase = nextPhase
          range = nextRange
          view = nextView
        },
        settle(index) {
          settled.add(index)
        },
      })
      break
  }
  phase = 'Complete'
  range = null
  view = {}
  if (!isSearching(id)) items.forEach((_, i) => settled.add(i))
  const result = isSearching(id)
    ? found === null
      ? `${input.target} was not found.`
      : `Found ${input.target} at index ${found} (first occurrence).`
    : `Sorted array: ${items.length ? items.map((item) => item.value).join(', ') : '(empty)'}.`
  mark('complete', finalLine, result, found === null ? [] : [found])
  return { steps, items: items.slice(), found, counters: { ...counters }, result }
}

export type ArrayRun = ReturnType<typeof runArray>
