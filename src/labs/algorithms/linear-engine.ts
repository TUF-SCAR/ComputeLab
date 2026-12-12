import { integer, MAX_ITEMS } from './inputs'
import { validLinearInput } from './linear-config'
import type { LinearId, LinearInput } from './linear-config'
import type { Item } from './array-engine'
import { recordOperation } from './operations'
import type { Operation, OperationSpec } from './operations'

type Dense = { kind: 'array' | 'stack' | 'queue' | 'deque'; items: Item[]; nextId: number }
type Link = Item & Readonly<{ next: number | null }>
type Linked = {
  kind: 'singly-linked-list'
  nodes: Record<number, Link>
  head: number | null
  size: number
  nextId: number
}
type Ring = {
  kind: 'circular-queue'
  slots: (Item | null)[]
  front: number
  size: number
  nextId: number
}
export type LinearState = Dense | Linked | Ring

const reset = { id: 'reset', label: 'Clear structure' }
const insert = { id: 'insert', label: 'Insert at index', index: true, value: true }
const remove = { id: 'remove', label: 'Delete at index', index: true }
const find = { id: 'find', label: 'Find first value', value: true }

export const linearOperations: Record<LinearId, readonly OperationSpec[]> = {
  array: [
    { id: 'access', label: 'Access index', index: true },
    find,
    insert,
    remove,
    { id: 'set', label: 'Update index', index: true, value: true },
    reset,
  ],
  'singly-linked-list': [
    insert,
    remove,
    find,
    { id: 'traverse', label: 'Traverse from head' },
    reset,
  ],
  stack: [
    { id: 'push', label: 'Push', value: true },
    { id: 'pop', label: 'Pop' },
    { id: 'peek', label: 'Peek at top' },
    reset,
  ],
  queue: [
    { id: 'push', label: 'Enqueue', value: true },
    { id: 'remove-front', label: 'Dequeue' },
    { id: 'front', label: 'Inspect front' },
    reset,
  ],
  'circular-queue': [
    { id: 'push', label: 'Enqueue', value: true },
    { id: 'remove-front', label: 'Dequeue' },
    { id: 'front', label: 'Inspect front' },
    reset,
  ],
  deque: [
    { id: 'push', label: 'Add to rear', value: true },
    { id: 'add-front', label: 'Add to front', value: true },
    { id: 'pop', label: 'Remove from rear' },
    { id: 'remove-front', label: 'Remove from front' },
    { id: 'front', label: 'Inspect front' },
    { id: 'peek', label: 'Inspect rear' },
    reset,
  ],
}

export function createLinear(kind: LinearId, input: LinearInput): LinearState {
  if (!validLinearInput(kind, input)) throw new Error('This structure configuration is invalid.')
  const items = input.values.map((value, id) => ({ id, value }))
  const nextId = items.length
  if (kind === 'singly-linked-list') {
    return {
      kind,
      nodes: Object.fromEntries(
        items.map((item, index) => [item.id, { ...item, next: items[index + 1]?.id ?? null }]),
      ),
      head: items[0]?.id ?? null,
      size: items.length,
      nextId,
    }
  }
  if (kind === 'circular-queue') {
    const { capacity, front } = input
    if (capacity === undefined || front === undefined)
      throw new Error('Set the ring capacity and front.')
    const slots: Ring['slots'] = Array.from({ length: capacity }, () => null)
    items.forEach((item, index) => {
      slots[(front + index) % capacity] = item
    })
    return { kind, slots, front, size: items.length, nextId }
  }
  return { kind, items, nextId }
}

export function linkedItems(state: Linked) {
  const result: Link[] = []
  let current = state.head
  while (current !== null) {
    const node: Link = state.nodes[current]!
    result.push(node)
    current = node.next
  }
  return result
}

export function linearInput(state: LinearState): LinearInput {
  if (state.kind === 'circular-queue') {
    const { slots, size, front } = state
    const values = Array.from(
      { length: size },
      (_, index) => slots[(front + index) % slots.length]!.value,
    )
    return { values, capacity: slots.length, front }
  }
  const items = state.kind === 'singly-linked-list' ? linkedItems(state) : state.items
  return { values: items.map((item) => item.value) }
}

function position(index: unknown, limit: number) {
  if (!integer(index, 0, limit)) {
    throw new Error(limit < 0 ? 'The structure is empty.' : `Index must be from 0 to ${limit}.`)
  }
  return index
}

export function operateLinear(initial: LinearState, operation: Operation) {
  const spec = linearOperations[initial.kind].find((entry) => entry.id === operation.id)
  if (!spec) throw new Error('This operation is not available for the selected structure.')
  if (spec.value && !integer(operation.value)) throw new Error('Enter a bounded whole number.')
  if (initial.kind === 'circular-queue') return operateRing(initial, operation, spec.label)
  if (initial.kind === 'singly-linked-list') return operateLinked(initial, operation, spec.label)
  return operateDense(initial, operation, spec.label)
}

function operateDense(initial: Dense, operation: Operation, label: string) {
  const state = { ...initial, items: initial.items.slice() }
  const { items } = state
  const trace = recordOperation<LinearState>(() => ({ ...state, items: items.slice() }), label)
  const value = operation.value!
  const size = items.length
  const makeItem = () => ({ id: state.nextId++, value })
  switch (operation.id) {
    case 'reset':
      items.length = 0
      trace.emit('remove', 2, 'Clear all slots.')
      return trace.finish('Structure cleared.')
    case 'access':
    case 'front':
    case 'peek': {
      const index = position(
        operation.id === 'access' ? operation.index : operation.id === 'front' ? 0 : size - 1,
        size - 1,
      )
      const item = items[index]!
      trace.emit('read', 1, `Read ${item.value} at index ${index}.`, [index])
      return trace.finish(`Value at index ${index} is ${item.value}.`, item.value)
    }
    case 'find': {
      for (let index = 0; index < size; index++) {
        trace.emit(
          'comparison',
          1,
          `Compare ${items[index]!.value} with ${value} at index ${index}.`,
          [index],
        )
        if (items[index]!.value === value)
          return trace.finish(`First match at index ${index}.`, index)
      }
      return trace.finish(`${value} was not found.`)
    }
    case 'set': {
      const index = position(operation.index, size - 1)
      items[index] = { ...items[index]!, value }
      trace.emit('write', 2, `Replace the value at index ${index} with ${value}.`, [index])
      return trace.finish(`Updated index ${index}.`, value)
    }
    case 'push':
    case 'add-front':
    case 'insert': {
      if (size >= MAX_ITEMS) throw new Error(`The structure already holds ${MAX_ITEMS} values.`)
      const index = position(
        operation.id === 'insert' ? operation.index : operation.id === 'push' ? size : 0,
        size,
      )
      for (let i = size; i > index; i--) {
        items[i] = items[i - 1]!
        trace.emit('shift', 2, `Shift the item from index ${i - 1} to ${i}.`, [i - 1, i])
      }
      items[index] = makeItem()
      trace.emit('insert', 3, `Write ${value} at index ${index}.`, [index])
      return trace.finish(`Inserted ${value} at index ${index}.`, value)
    }
    default: {
      const index = position(
        operation.id === 'remove' ? operation.index : operation.id === 'pop' ? size - 1 : 0,
        size - 1,
      )
      const removed = items[index]!
      trace.emit('read', 1, `Select ${removed.value} for removal.`, [index])
      for (let i = index; i < size - 1; i++) {
        items[i] = items[i + 1]!
        trace.emit('shift', 2, `Shift the item at index ${i + 1} to ${i}.`, [i, i + 1])
      }
      items.pop()
      trace.emit('remove', 3, 'Release the last slot.')
      return trace.finish(`Removed ${removed.value} from index ${index}.`, removed.value)
    }
  }
}

function operateLinked(initial: Linked, operation: Operation, label: string) {
  const state = { ...initial, nodes: { ...initial.nodes } }
  const trace = recordOperation<LinearState>(() => ({ ...state, nodes: { ...state.nodes } }), label)
  if (operation.id === 'reset') {
    state.nodes = {}
    state.head = null
    state.size = 0
    trace.emit('head', 2, 'Clear every node and reset the head reference.')
    return trace.finish('List cleared.')
  }
  if (operation.id === 'find' || operation.id === 'traverse') {
    const seen: number[] = []
    let current = state.head
    while (current !== null) {
      const node: Link = state.nodes[current]!
      trace.emit(
        operation.id === 'find' ? 'comparison' : 'read',
        1,
        operation.id === 'find'
          ? `Compare node #${node.id} (${node.value}) with ${operation.value}.`
          : `Visit node #${node.id} with value ${node.value}.`,
        [node.id],
      )
      if (operation.id === 'find' && node.value === operation.value) {
        return trace.finish(`Found ${node.value} at index ${seen.length}.`, seen.length)
      }
      seen.push(node.value)
      current = node.next
    }
    return operation.id === 'traverse'
      ? trace.finish(`Traversal: ${seen.join(' → ') || '(empty)'}.`, seen)
      : trace.finish(`${operation.value} was not found.`)
  }

  const inserting = operation.id === 'insert'
  if (inserting && state.size >= MAX_ITEMS)
    throw new Error(`The list already holds ${MAX_ITEMS} nodes.`)
  const index = position(operation.index, inserting ? state.size : state.size - 1)
  let previous: number | null = null
  let current = state.head
  for (let i = 0; i < index; i++) {
    previous = current!
    current = state.nodes[previous]!.next
    trace.emit(
      'read',
      1,
      `Follow node #${previous} to ${current === null ? 'the end' : `node #${current}`}.`,
      [previous],
    )
  }

  function pointTo(next: number | null) {
    if (previous === null) state.head = next
    else state.nodes[previous] = { ...state.nodes[previous]!, next }
    trace.emit(
      'link',
      2,
      `${previous === null ? 'Head' : `Node #${previous}`} now points to ${next === null ? 'null' : `node #${next}`}.`,
      [previous, next].filter((id): id is number => id !== null),
    )
  }

  if (inserting) {
    const node = { id: state.nextId++, value: operation.value!, next: current }
    state.nodes[node.id] = node
    trace.emit('insert', 3, `Allocate node #${node.id} and set its next reference.`, [node.id])
    state.size++
    pointTo(node.id)
    return trace.finish(`Inserted ${node.value} at index ${index}.`, node.value)
  }

  const removed = state.nodes[current!]!
  pointTo(removed.next)
  delete state.nodes[removed.id]
  state.size--
  trace.emit('remove', 3, `Remove the now-unlinked node #${removed.id}.`, [removed.id])
  return trace.finish(`Removed ${removed.value} from index ${index}.`, removed.value)
}

function operateRing(initial: Ring, operation: Operation, label: string) {
  const state = { ...initial, slots: initial.slots.slice() }
  const { slots } = state
  const trace = recordOperation<LinearState>(() => ({ ...state, slots: slots.slice() }), label)
  if (operation.id === 'reset') {
    slots.fill(null)
    state.front = 0
    state.size = 0
    trace.emit('remove', 2, 'Clear the ring and reset front to index 0.')
    return trace.finish('Circular queue cleared.')
  }
  if (operation.id === 'push') {
    if (state.size === slots.length) throw new Error('The circular queue is full.')
    const index = (state.front + state.size) % slots.length
    trace.emit('bounds', 1, `Compute (front + size) modulo capacity: index ${index}.`, [index])
    slots[index] = { id: state.nextId++, value: operation.value! }
    state.size++
    trace.emit('insert', 2, `Store ${operation.value} in slot ${index}.`, [index])
    return trace.finish(`Enqueued ${operation.value} at index ${index}.`, index)
  }
  if (!state.size) throw new Error('The circular queue is empty.')
  const index = state.front
  const value = slots[index]!.value
  trace.emit('read', 1, `Inspect ${value} at front index ${index}.`, [index])
  if (operation.id === 'front') return trace.finish(`Front value is ${value}.`, value)
  slots[index] = null
  state.front = (state.front + 1) % slots.length
  state.size--
  trace.emit('remove', 2, `Clear slot ${index} and advance front to ${state.front}.`, [
    index,
    state.front,
  ])
  return trace.finish(`Dequeued ${value}.`, value)
}
