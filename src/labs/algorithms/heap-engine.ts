import { integer, MAX_ITEMS } from './inputs'
import { recordOperation } from './operations'
import type { Operation, OperationSpec } from './operations'
import type { Item } from './array-engine'
import type { LinearInput } from './linear-config'
import { validHeapInput } from './linear-config'

export type HeapState = { items: Item[]; nextId: number }

export const heapOperations: readonly OperationSpec[] = [
  { id: 'insert', label: 'Insert value', value: true },
  { id: 'peek', label: 'Inspect minimum' },
  { id: 'extract', label: 'Extract minimum' },
  { id: 'reset', label: 'Clear heap' },
]

function heapRecorder(state: HeapState, label: string) {
  const { items } = state
  const trace = recordOperation(() => ({ ...state, items: items.slice() }), label)
  function smaller(left: number, right: number) {
    trace.emit('comparison', 1, `Compare ${items[left]!.value} with ${items[right]!.value}.`, [
      left,
      right,
    ])
    return items[left]!.value < items[right]!.value
  }
  function swap(a: number, b: number) {
    const first = items[a]!
    const second = items[b]!
    items[a] = second
    items[b] = first
    trace.emit('swap', 2, `Exchange ${first.value} and ${second.value}.`, [a, b])
  }
  function siftDown(index: number) {
    while (2 * index + 1 < items.length) {
      let smallest = index
      const left = 2 * index + 1
      const right = left + 1
      if (smaller(left, smallest)) smallest = left
      if (right < items.length && smaller(right, smallest)) smallest = right
      if (smallest === index) break
      swap(index, smallest)
      index = smallest
    }
  }
  return { trace, smaller, swap, siftDown }
}

export function buildMinHeap(input: LinearInput) {
  if (!validHeapInput(input)) throw new Error('Use up to 32 bounded values for a heap.')
  const items = input.values.map((value, id) => ({ id, value }))
  const { trace, siftDown } = heapRecorder({ items, nextId: items.length }, 'Build heap')
  for (let start = Math.floor(items.length / 2) - 1; start >= 0; start--) {
    trace.emit(
      'bounds',
      1,
      `Sift down from index ${start}, with both child subtrees already processed.`,
      [start],
    )
    siftDown(start)
  }
  return trace.finish(`Built a min heap with ${items.length} item${items.length === 1 ? '' : 's'}.`)
}

export function operateMinHeap(initial: HeapState, operation: Operation) {
  const spec = heapOperations.find((item) => item.id === operation.id)
  if (!spec) throw new Error('This operation is not available for the heap.')
  const state = { ...initial, items: initial.items.slice() }
  const { items } = state
  const { trace, smaller, swap, siftDown } = heapRecorder(state, spec.label)
  if (operation.id === 'reset') {
    items.length = 0
    trace.emit('remove', 3, 'Release every heap slot.')
    return trace.finish('Heap cleared.')
  }
  if (operation.id === 'insert') {
    const value = operation.value
    if (!integer(value)) throw new Error('Enter a bounded whole number.')
    if (items.length >= MAX_ITEMS) throw new Error(`The heap already holds ${MAX_ITEMS} items.`)
    items.push({ id: state.nextId++, value })
    let index = items.length - 1
    trace.emit('insert', 3, `Append ${value} at index ${index} before sifting up.`, [index])
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2)
      if (!smaller(index, parent)) break
      swap(index, parent)
      index = parent
    }
    return trace.finish(`Inserted ${value} and restored the min-heap property.`, value)
  }

  const root = items[0]
  if (!root) throw new Error('The heap is empty.')
  trace.emit('read', 1, `The minimum is ${root.value} at the root.`, [0])
  if (operation.id === 'peek') return trace.finish(`Minimum is ${root.value}.`, root.value)
  const tail = items.pop()!
  if (items.length) items[0] = tail
  trace.emit(
    'remove',
    3,
    items.length
      ? `Remove the minimum and move ${tail.value} from the last slot to the root.`
      : 'Remove the only item.',
    [0],
  )
  if (items.length) siftDown(0)
  return trace.finish(`Extracted minimum ${root.value}.`, root.value)
}
