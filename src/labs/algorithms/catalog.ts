import { validArrayInput, validBinaryInput } from './inputs'
import { validBstInput, validHeapInput, validLinearInput } from './linear-config'
import type { LinearId } from './linear-config'
import { validGraph } from './graph-input'

const sorting = 'Sorting'
const searching = 'Searching'

export type ExperimentCategory =
  'Sorting' | 'Searching' | 'Linear data structures' | 'Trees and heaps' | 'Graphs'

export function lesson<Id extends string>(
  id: Id,
  title: string,
  category: ExperimentCategory,
  objective: string,
  validateConfiguration: (value: unknown) => boolean = validArrayInput,
) {
  return {
    labId: 'algorithms' as const,
    id,
    title,
    category,
    objectives: [objective],
    configurationVersion: 1,
    validateConfiguration,
  }
}

function linearLesson(id: LinearId, title: string, objective: string) {
  return lesson(id, title, 'Linear data structures', objective, (value) =>
    validLinearInput(id, value),
  )
}

export const algorithmExperiments = [
  lesson(
    'bubble-sort',
    'Bubble Sort',
    sorting,
    'Track adjacent exchanges on a list containing duplicates and identify the first matching item after sorting.',
  ),
  lesson(
    'selection-sort',
    'Selection Sort',
    sorting,
    'Count how many keys the minimum-selection passes inspect on the challenge input.',
  ),
  lesson(
    'insertion-sort',
    'Insertion Sort',
    sorting,
    'Follow shifts through the sorted prefix and identify the final position of the first duplicate.',
  ),
  lesson(
    'merge-sort',
    'Merge Sort',
    sorting,
    'Merge equal values from opposite halves and track the identity of the first one.',
  ),
  lesson(
    'quick-sort',
    'Quick Sort',
    sorting,
    'Follow the first partition and identify the pivot’s final position.',
  ),
  lesson(
    'heap-sort',
    'Heap Sort',
    sorting,
    'Follow the max heap and count exchanges as each maximum leaves the heap.',
  ),
  lesson(
    'linear-search',
    'Linear Search',
    searching,
    'Find the first occurrence of a target in an unsorted list.',
  ),
  lesson(
    'binary-search',
    'Binary Search',
    searching,
    'Use a sorted list and follow the narrowed ranges to the first duplicate match.',
    validBinaryInput,
  ),
  linearLesson(
    'array',
    'Array',
    'Insert into a filled array and identify which value moves into the following slot.',
  ),
  linearLesson(
    'singly-linked-list',
    'Singly Linked List',
    'Delete the head and identify the next reachable node.',
  ),
  linearLesson(
    'stack',
    'Stack',
    'Identify which item a pop removes under last-in, first-out ordering.',
  ),
  linearLesson(
    'queue',
    'Queue',
    'Identify which item a dequeue removes under first-in, first-out ordering.',
  ),
  linearLesson(
    'circular-queue',
    'Circular Queue',
    'Track the physical insertion index when the queue wraps past its last slot.',
  ),
  linearLesson('deque', 'Deque', 'Add a value to one end and identify the value at the other end.'),
  lesson(
    'binary-search-tree',
    'Binary Search Tree',
    'Trees and heaps',
    'Delete a root with two children and identify the successor that replaces it.',
    validBstInput,
  ),
  lesson(
    'binary-min-heap',
    'Binary Min Heap',
    'Trees and heaps',
    'Extract the minimum and identify the root after the heap is repaired.',
    validHeapInput,
  ),
  lesson(
    'breadth-first-search',
    'Breadth-First Search',
    'Graphs',
    'Trace the queue through a cycle and identify the third visited vertex.',
    validGraph,
  ),
  lesson(
    'depth-first-search',
    'Depth-First Search',
    'Graphs',
    'Follow the deep branch before backtracking and identify the third visited vertex.',
    validGraph,
  ),
  lesson(
    'dijkstra-shortest-path',
    'Dijkstra’s Shortest Path',
    'Graphs',
    'Follow edge relaxation through a zero-weight edge and find the final distance to the destination.',
    validGraph,
  ),
] as const
