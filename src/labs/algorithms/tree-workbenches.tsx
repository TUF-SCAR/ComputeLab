import type { ExperimentDefinition } from '../registry'
import type { Json } from '../../supabase/types'
import { StructureWorkbench } from './structure-workbench'
import type { StructureModel } from './structure-workbench'
import { bstInput, bstOperations, createBst, operateBst } from './tree-engine'
import type { BstState } from './tree-engine'
import { buildMinHeap, heapOperations, operateMinHeap } from './heap-engine'
import { validBstInput, validHeapInput } from './linear-config'
import type { HeapState } from './heap-engine'
import { TreeDiagram } from './tree-diagram'

const bst: StructureModel<BstState> = {
  accepts: validBstInput,
  create: createBst,
  configure: bstInput,
  operate: operateBst,
  operations: bstOperations,
  render: (state, active) => (
    <TreeDiagram
      nodes={Object.values(state.nodes)}
      root={state.root}
      active={active}
      label="Search tree"
    />
  ),
  description:
    'Every left key is smaller than its parent and every right key is larger. A search tree supports key lookup and listing keys in order. This unbalanced tree rejects duplicate keys. Search, insertion and deletion take Θ(h) for height h, up to Θ(n) on skewed data. Depth-first traversals process root before, between, or after its subtrees. Level order uses a queue. Every traversal visits each node once.',
  pseudocode: [
    'Read the root and current links',
    'Compare keys down one branch or visit the next traversal node',
    'Attach a new leaf or find the in-order successor',
    'Reconnect the parent and child links when deleting',
    'Return the found key or visitation order',
  ],
  challenge: {
    input: { values: [8, 4, 12, 10, 14] },
    prompt: 'Delete key 8. Which key becomes the new root?',
    answer: (operation, outcome) =>
      operation.id === 'remove' && operation.value === 8 && outcome.state.root !== null
        ? String(outcome.state.nodes[outcome.state.root]!.value)
        : null,
  },
}

const heap: StructureModel<HeapState> = {
  accepts: validHeapInput,
  create: (input) => buildMinHeap(input).state,
  build: buildMinHeap,
  configure: (state) => ({ values: state.items.map((item) => item.value) }),
  operate: operateMinHeap,
  operations: heapOperations,
  render: (state, active) => (
    <>
      <ol className="lab-array" aria-label="Heap array">
        {state.items.map((item, index) => (
          <li key={index} data-active={active.includes(index)}>
            <span>Index {index}</span>
            <strong>{item.value}</strong>
            <span>Item #{item.id + 1}</span>
          </li>
        ))}
      </ol>
      <TreeDiagram
        root={state.items.length ? 0 : null}
        label="Min-heap tree"
        active={active}
        nodes={state.items.map((item, index) => ({
          id: index,
          value: item.value,
          left: 2 * index + 1 < state.items.length ? 2 * index + 1 : null,
          right: 2 * index + 2 < state.items.length ? 2 * index + 2 : null,
        }))}
      />
    </>
  ),
  description:
    'A min heap is complete and each parent is at most its children. A priority queue can use it to remove the smallest key first. Duplicate values are allowed. Bottom-up construction takes Θ(n), reading the minimum is Θ(1), and insertion and extraction take O(log n). The array and tree show the same slots.',
  pseudocode: [
    'Read the underlying array',
    'Compare a parent and its child or choose a build root',
    'Exchange out-of-order values and continue sifting',
    'Append a new item or remove and replace the minimum',
    'Return the restored heap or reported minimum',
  ],
  challenge: {
    input: { values: [8, 3, 6, 1] },
    prompt: 'Extract the minimum once. Which value is then at the root?',
    answer: (operation, outcome) =>
      operation.id === 'extract' && outcome.state.items[0]
        ? String(outcome.state.items[0].value)
        : null,
  },
}

type Props = {
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (configuration: Json) => void
}

export function BstWorkbench(props: Props) {
  return <StructureWorkbench {...props} model={bst} />
}
export function HeapWorkbench(props: Props) {
  return <StructureWorkbench {...props} model={heap} />
}
