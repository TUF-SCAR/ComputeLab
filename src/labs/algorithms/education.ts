import type { ArrayExperimentId } from './array-engine'
import type { ArrayInput } from './inputs'

type Explanation = {
  detail: string
  complexity: string
  properties: string
  code: readonly string[]
  challenge: { config: ArrayInput; question: string }
}

const duplicates = { values: [4, -1, 4, 2], target: 0 }
export const arrayEducation: Record<ArrayExperimentId, Explanation> = {
  'merge-sort': {
    detail:
      'Split the array into two halves, sort each recursively, then merge their front values back into the original range. Use it when equal records must keep their original order.',
    complexity:
      'Best, average and worst Θ(n log n) for this variant. Auxiliary algorithm space Θ(n) including the merge buffers.',
    properties:
      'Stable because equal buffer heads are taken from the left. The original array is written in place but the algorithm uses auxiliary arrays.',
    code: [
      'Read input',
      'Split a range with at least two items',
      'Recursively sort the halves',
      'Copy the sorted halves into two buffers',
      'Compare the available buffer heads',
      'Write the chosen head and advance its buffer',
      'Return from this merge',
      'Return the sorted array',
    ],
    challenge: {
      config: duplicates,
      question: 'What index contains the first original 4 (item #1) after the merge?',
    },
  },
  'quick-sort': {
    detail:
      'Partition around the last value, moving strictly smaller keys left. Place the pivot between the partitions and repeat on each side. Partitioning is useful for sorting arrays without a second array.',
    complexity:
      'Best and average Θ(n log n) on balanced or typical random distinct input. Worst Θ(n²) on sorted or all-equal input with this pivot. Call stack Θ(log n) when balanced, Θ(n) when skewed.',
    properties:
      'Unstable. Partitioning uses no extra array. Equal values may change their relative order.',
    code: [
      'Read input',
      'Choose the last item as pivot',
      'Compare each earlier item with the pivot',
      'Move smaller items to the left partition',
      'Move the pivot to the boundary',
      'Sort and return from the two partitions',
      'Return the sorted array',
    ],
    challenge: {
      config: duplicates,
      question: 'At which index did the very first pivot (value 2) finish partitioning?',
    },
  },
  'heap-sort': {
    detail:
      'Build a max heap bottom-up. Move the root to the last remaining position, shorten the heap, and repair it by sifting down. This gives a bounded worst-case running time without allocating a second array.',
    complexity:
      'Build Θ(n). Overall average and worst Θ(n log n), with best Θ(n) on an all-equal input for this early-stop variant. Auxiliary algorithm space Θ(1).',
    properties:
      'In-place and unstable. The tree shows the active heap region, which can temporarily violate the heap property during repair.',
    code: [
      'Read input',
      'Sift each non-leaf, from the bottom up',
      'Compare the parent and eligible children',
      'Exchange the larger child with its parent',
      'Move the root to the end of the active heap',
      'Shrink the heap and sift the new root',
      'Return the sorted array',
    ],
    challenge: {
      config: duplicates,
      question:
        'How many swaps were recorded, including exchanges that moved a maximum out of the heap?',
    },
  },
  'bubble-sort': {
    detail:
      'Compare neighbors and exchange them when the left value is larger. Each pass moves one maximum to its final position. An unchanged pass stops the sort. It is a simple way to demonstrate adjacent exchanges and early exit.',
    complexity: 'Best Θ(n). Average and worst Θ(n²). Auxiliary algorithm space Θ(1).',
    properties: 'Stable and in-place. Equal neighbors keep their order.',
    code: [
      'Read input',
      'For each shrinking unsorted range',
      'Compare adjacent values',
      'Swap when the left value is larger',
      'Mark the maximum final; stop after an unchanged pass',
      'Return the sorted array',
    ],
    challenge: {
      config: duplicates,
      question: 'What is the final zero-based index of the first original 4 (item #1)?',
    },
  },
  'selection-sort': {
    detail:
      'Scan the remaining values for a minimum and put it at the next position. The prefix contains values already placed in final order. It illustrates trading many comparisons for at most one exchange per pass.',
    complexity: 'Best, average and worst Θ(n²). Auxiliary algorithm space Θ(1).',
    properties: 'In-place. A distant exchange can reverse the order of equal items.',
    code: [
      'Read input',
      'Select the first unsorted item as candidate',
      'Compare each remaining item with the candidate',
      'Update the minimum when smaller',
      'Swap the minimum into the start of the range',
      'Mark the new position final',
      'Return the sorted array',
    ],
    challenge: {
      config: duplicates,
      question: 'How many value comparisons did the minimum-selection passes use?',
    },
  },
  'insertion-sort': {
    detail:
      'Hold the next item, shift larger entries in the sorted prefix right, and insert the held item into the open position. Useful on short or nearly sorted lists.',
    complexity: 'Best Θ(n). Average and worst Θ(n²). Auxiliary algorithm space Θ(1).',
    properties:
      'Stable and in-place. Equal values are never shifted past the held item. While shifting, an item can temporarily occupy two cells and the held item is outside the array.',
    code: [
      'Read input',
      'Hold the next key',
      'Compare the predecessor with the held key',
      'Shift a larger predecessor right',
      'Write the key into the open position if it moved',
      'Extend the sorted prefix',
      'Return the sorted array',
    ],
    challenge: {
      config: duplicates,
      question: 'After all shifts, what index contains the first original 4 (item #1)?',
    },
  },
  'linear-search': {
    detail:
      'Scan each element from left to right. Stop at the first match or when no elements remain. This works on unsorted data.',
    complexity: 'Best Θ(1). Average and worst Θ(n). Auxiliary algorithm space Θ(1).',
    properties: 'Returns the first matching index. Indices start at zero.',
    code: [
      'Read input and target',
      'Compare the next element with the target',
      'If equal, keep this index and stop',
      'Discard this position and advance',
      'Return the index or not found',
    ],
    challenge: {
      config: { values: [-2, 8, 8, 1], target: 8 },
      question: 'Which zero-based index is the first occurrence of 8?',
    },
  },
  'binary-search': {
    detail:
      'Inspect the middle of a sorted range. Remove one half after each comparison. When a match is found, store it and continue to the left. Use this for repeated lookups in sorted, indexable data.',
    complexity:
      'Best, average and worst Θ(log n) for this first-match loop on nonempty arrays. It keeps halving the range after finding a candidate. Validating a supplied array separately takes Θ(n). Auxiliary algorithm space Θ(1).',
    properties:
      'Requires ascending input and returns the first matching index. Indices start at zero.',
    code: [
      'Read ascending input and target',
      'Inspect the middle of the inclusive range',
      'If smaller, discard the middle and its left side',
      'If equal, remember the middle as a candidate',
      'If equal or larger, continue to its left',
      'Repeat until the range is empty',
      'Return the earliest match or not found',
    ],
    challenge: {
      config: { values: [-4, 1, 1, 4], target: 1 },
      question: 'Which zero-based index is the first occurrence of 1?',
    },
  },
}
