import { integer, MAX_ITEMS } from './inputs'
import { recordOperation } from './operations'
import type { Operation, OperationSpec } from './operations'
import type { LinearInput } from './linear-config'
import { validBstInput } from './linear-config'

type Side = 'left' | 'right'
type Node = Readonly<{ id: number; value: number; left: number | null; right: number | null }>
export type BstState = { root: number | null; nodes: Record<number, Node>; nextId: number }
type Visit = (node: Node) => void

export const bstOperations: readonly OperationSpec[] = [
  { id: 'insert', label: 'Insert key', value: true },
  { id: 'find', label: 'Search for key', value: true },
  { id: 'remove', label: 'Delete key', value: true },
  { id: 'in-order', label: 'In-order traversal' },
  { id: 'pre-order', label: 'Pre-order traversal' },
  { id: 'post-order', label: 'Post-order traversal' },
  { id: 'level-order', label: 'Level-order traversal' },
  { id: 'reset', label: 'Clear tree' },
]

function locate(state: BstState, value: number, compare?: Visit) {
  let parent: number | null = null
  let side: Side = 'left'
  let pointer = state.root
  while (pointer !== null) {
    const node: Node = state.nodes[pointer]!
    compare?.(node)
    if (value === node.value) break
    parent = node.id
    side = value < node.value ? 'left' : 'right'
    pointer = node[side]
  }
  return { pointer, parent, side }
}

function attach(state: BstState, parent: number | null, side: Side, child: number | null) {
  if (parent === null) state.root = child
  else state.nodes[parent] = { ...state.nodes[parent]!, [side]: child }
}

function add(state: BstState, value: number, parent: number | null, side: Side) {
  const id = state.nextId++
  state.nodes[id] = { id, value, left: null, right: null }
  attach(state, parent, side, id)
  return id
}

export function createBst(input: LinearInput) {
  if (!validBstInput(input))
    throw new Error('Enter at most 32 distinct keys. This tree rejects duplicate keys.')
  const state: BstState = { root: null, nodes: {}, nextId: 0 }
  for (const value of input.values) {
    const { parent, side } = locate(state, value)
    add(state, value, parent, side)
  }
  return state
}

function visitTree(state: BstState, order: string, visit: Visit) {
  if (order === 'level-order') {
    const queue = state.root === null ? [] : [state.root]
    for (let index = 0; index < queue.length; index++) {
      const node = state.nodes[queue[index]!]!
      visit(node)
      if (node.left !== null) queue.push(node.left)
      if (node.right !== null) queue.push(node.right)
    }
    return
  }
  function walk(id: number | null) {
    if (id === null) return
    const node = state.nodes[id]!
    if (order === 'pre-order') visit(node)
    walk(node.left)
    if (order === 'in-order') visit(node)
    walk(node.right)
    if (order === 'post-order') visit(node)
  }
  walk(state.root)
}

export function bstInput(state: BstState): LinearInput {
  const values: number[] = []
  visitTree(state, 'pre-order', (node) => values.push(node.value))
  return { values }
}

export function operateBst(initial: BstState, operation: Operation) {
  const spec = bstOperations.find((item) => item.id === operation.id)
  if (!spec) throw new Error('This operation is not available for the search tree.')
  const state = { ...initial, nodes: { ...initial.nodes } }
  const trace = recordOperation(() => ({ ...state, nodes: { ...state.nodes } }), spec.label)
  if (operation.id === 'reset') {
    state.root = null
    state.nodes = {}
    trace.emit('remove', 3, 'Clear the root and all nodes.')
    return trace.finish('Search tree cleared.')
  }
  if (!spec.value) {
    const output: number[] = []
    visitTree(state, operation.id, (node) => {
      output.push(node.value)
      trace.emit('visit', 1, `Visit ${node.value}. Order so far: ${output.join(', ')}.`, [node.id])
    })
    return trace.finish(`Traversal: ${output.join(' → ') || '(empty)'}.`, output)
  }
  const { value } = operation
  if (!integer(value)) throw new Error('Enter a bounded whole number.')
  const { pointer, parent, side } = locate(state, value, (node) => {
    trace.emit(
      'comparison',
      1,
      value === node.value
        ? `Key ${value} matches this node.`
        : `Compare ${value} with ${node.value} and take the ${value < node.value ? 'left' : 'right'} branch.`,
      [node.id],
    )
  })
  if (operation.id === 'find') {
    return pointer === null
      ? trace.finish(`${value} was not found.`)
      : trace.finish(`Found key ${value}.`, value)
  }
  if (operation.id === 'insert') {
    if (pointer !== null) throw new Error('Duplicate keys are not allowed in this search tree.')
    if (Object.keys(state.nodes).length >= MAX_ITEMS)
      throw new Error(`This tree already holds ${MAX_ITEMS} nodes.`)
    const id = add(state, value, parent, side)
    trace.emit(
      'insert',
      2,
      parent === null
        ? `${value} becomes the root.`
        : `Attach ${value} as the ${side} child of ${state.nodes[parent]!.value}.`,
      [id],
    )
    return trace.finish(`Inserted key ${value}.`, value)
  }
  if (pointer === null) return trace.finish(`Key ${value} was not found. No node was removed.`)

  const target = state.nodes[pointer]!
  if (target.left === null || target.right === null) {
    const child = target.left ?? target.right
    attach(state, parent, side, child)
    delete state.nodes[pointer]
    trace.emit(
      'link',
      3,
      child === null
        ? `Remove leaf ${value}.`
        : `Replace ${value} with its only child ${state.nodes[child]!.value}.`,
      child === null ? [] : [child],
    )
  } else {
    let successorParent = pointer
    let successor = state.nodes[target.right]!
    trace.emit('visit', 2, 'Find the smallest key in the right subtree.', [successor.id])
    while (successor.left !== null) {
      successorParent = successor.id
      successor = state.nodes[successor.left]!
      trace.emit('visit', 2, `Follow the left link to ${successor.value}.`, [successor.id])
    }
    if (successorParent !== pointer) attach(state, successorParent, 'left', successor.right)
    state.nodes[successor.id] = {
      ...successor,
      left: target.left,
      right: successorParent === pointer ? successor.right : target.right,
    }
    attach(state, parent, side, successor.id)
    delete state.nodes[pointer]
    trace.emit(
      'link',
      3,
      `Move successor ${successor.value} into the removed node’s position and reconnect its links.`,
      [successor.id],
    )
  }
  return trace.finish(`Deleted key ${value}.`, value)
}
