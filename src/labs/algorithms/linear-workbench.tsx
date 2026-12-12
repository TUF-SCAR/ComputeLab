import type { ExperimentDefinition } from '../registry'
import type { Json } from '../../supabase/types'
import { StructureWorkbench } from './structure-workbench'
import type { StructureModel } from './structure-workbench'
import { validLinearInput } from './linear-config'
import type { LinearId } from './linear-config'
import {
  createLinear,
  linkedItems,
  linearInput,
  linearOperations,
  operateLinear,
} from './linear-engine'
import type { LinearState } from './linear-engine'

const lessons: Record<
  LinearId,
  Pick<StructureModel<LinearState>, 'description' | 'pseudocode' | 'challenge'>
> = {
  array: {
    description:
      'An array represents ordered slots and supports direct zero-based indexing, useful when records are identified by position. Access and updating a known slot take Θ(1). Searching or shifting a suffix takes Θ(n) in the worst case. Copying the lab snapshot uses separate storage.',
    pseudocode: [
      'Read the current array',
      'Read the selected slot or compare values in order',
      'Shift the affected suffix or write a replacement',
      'Insert into the open slot or remove the final duplicate',
      'Report the result',
    ],
    challenge: {
      input: { values: [8, 2] },
      prompt: 'Insert 9 at index 1. What value moves to index 2?',
      answer: (op, result) =>
        op.id === 'insert' && op.index === 1 && op.value === 9
          ? String(linearInput(result.state).values[2])
          : null,
    },
  },
  'singly-linked-list': {
    description:
      'Each node has a separate identity and a next reference. The head points to the first node. A list follows links to find an index, so locating an arbitrary position takes Θ(n). Editing a known link uses constant work, useful for frequent insertions at the head.',
    pseudocode: [
      'Read the head and nodes',
      'Follow next references from the head',
      'Change the head or predecessor link',
      'Allocate the inserted node or remove the unlinked node',
      'Report the result',
    ],
    challenge: {
      input: { values: [8, 2, 8] },
      prompt: 'Delete index 0. What value is now at the head?',
      answer: (op, result) =>
        op.id === 'remove' && op.index === 0 ? String(linearInput(result.state).values[0]) : null,
    },
  },
  stack: {
    description:
      'A stack serves the most recently pushed item first, like undoing the most recent edit. Push and pop operate at the top, and peek leaves the stack intact. Stack end operations are amortized Θ(1) on a dynamic array, excluding trace snapshots.',
    pseudocode: [
      'Read the current stack',
      'Inspect the top for peek or pop',
      'Clear the stack if requested',
      'Append a pushed item or remove the top',
      'Report the observed value or new state',
    ],
    challenge: {
      input: { values: [8, 2, 5] },
      prompt: 'Pop once. Which value comes off the stack?',
      answer: (op, result) => (op.id === 'pop' ? String(result.output) : null),
    },
  },
  queue: {
    description:
      'A queue returns the earliest enqueued item first, as in jobs run in arrival order. This compact array example enqueues at the rear and shifts remaining items after dequeue, so dequeue can take Θ(n). The circular queue avoids those shifts.',
    pseudocode: [
      'Read the queue in FIFO order',
      'Read the front or select it for removal',
      'Shift the remaining items when dequeuing',
      'Append at the rear or release the vacated final slot',
      'Report the result',
    ],
    challenge: {
      input: { values: [8, 2, 5] },
      prompt: 'Dequeue once. Which value comes off the queue?',
      answer: (op, result) => (op.id === 'remove-front' ? String(result.output) : null),
    },
  },
  'circular-queue': {
    description:
      'A ring reuses fixed slots, useful for a bounded buffer. Insert at (front + size) modulo capacity. Removal advances front modulo capacity. Zero items means empty and size equal to capacity means full. Access and updates use Θ(1) algorithm work.',
    pseudocode: [
      'Read the ring and item count',
      'Inspect front or calculate the next insertion slot',
      'Write or clear a slot and update front and size',
      'Keep the result in FIFO order across the wrap',
      'Report the result',
    ],
    challenge: {
      input: { values: [10, 20], capacity: 4, front: 3 },
      prompt: 'Enqueue 30. In which physical slot was 30 stored?',
      answer: (op, result) => (op.id === 'push' && op.value === 30 ? String(result.output) : null),
    },
  },
  deque: {
    description:
      'A deque allows insertion and removal at both ends, useful for a window that drops old entries and adds new ones. This compact array representation shifts values at the front, using up to Θ(n) work. A double-ended ring can avoid shifts and support amortized Θ(1) end operations.',
    pseudocode: [
      'Read both ends of the deque',
      'Inspect the selected end',
      'Shift the array representation for front edits',
      'Insert or remove the requested item',
      'Report the result',
    ],
    challenge: {
      input: { values: [8, 2] },
      prompt: 'Add −3 to the front. Which value remains at the rear?',
      answer: (op, result) =>
        op.id === 'add-front' && op.value === -3
          ? String(linearInput(result.state).values.at(-1))
          : null,
    },
  },
}

export function LinearWorkbench({
  id,
  experiment,
  restored,
  store,
}: {
  id: LinearId
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (config: Json) => void
}) {
  return (
    <StructureWorkbench
      experiment={experiment}
      restored={restored}
      store={store}
      model={{
        ...lessons[id],
        accepts: (value) => validLinearInput(id, value),
        create: (input) => createLinear(id, input),
        configure: linearInput,
        operate: operateLinear,
        render: renderLinear,
        operations: linearOperations[id],
      }}
    />
  )
}

function renderLinear(state: LinearState, active: readonly number[]) {
  if (state.kind === 'circular-queue') {
    const rear = state.size ? (state.front + state.size - 1) % state.slots.length : null
    const next =
      state.size < state.slots.length ? (state.front + state.size) % state.slots.length : null
    return (
      <>
        <p>
          Size {state.size} of {state.slots.length}. Front {state.front}. Rear {rear ?? 'none'}.
          Next insertion {next ?? 'full'}.
        </p>
        <ol className="lab-array" aria-label="Physical queue slots">
          {state.slots.map((item, index) => (
            <li key={index} data-active={active.includes(index)}>
              <span>Slot {index}</span>
              <strong>{item?.value ?? 'Empty'}</strong>
              {index === state.front && <span>Front pointer</span>}
              {index === rear && <span>Rear</span>}
            </li>
          ))}
        </ol>
        <p>FIFO order {linearInput(state).values.join(' → ') || '(empty)'}.</p>
      </>
    )
  }
  if (state.kind === 'singly-linked-list') {
    return (
      <>
        <p>
          Head {state.head === null ? 'null' : `#${state.head}`}. Reachable order{' '}
          {linkedItems(state)
            .map((node) => node.value)
            .join(' → ') || '(empty)'}
          .
        </p>
        <ol className="lab-array" aria-label="List nodes and links">
          {Object.values(state.nodes).map((node) => (
            <li key={node.id} data-active={active.includes(node.id)}>
              <span>Node #{node.id}</span>
              <strong>{node.value}</strong>
              <span>Next {node.next === null ? 'null' : `#${node.next}`}</span>
            </li>
          ))}
        </ol>
      </>
    )
  }
  return state.items.length > 0 ? (
    <ol className="lab-array" aria-label="Structure values">
      {state.items.map((item, index) => (
        <li key={index} data-active={active.includes(index)}>
          <span>Index {index}</span>
          <strong>{item.value}</strong>
          {state.kind === 'stack' && index === state.items.length - 1 && <span>Top</span>}
          {(state.kind === 'queue' || state.kind === 'deque') && index === 0 && <span>Front</span>}
          {(state.kind === 'queue' || state.kind === 'deque') &&
            index === state.items.length - 1 && <span>Rear</span>}
        </li>
      ))}
    </ol>
  ) : (
    <p>The structure is empty.</p>
  )
}
