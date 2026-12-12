import type { Item } from './array-engine'

export const expandedSortIds = ['merge-sort', 'quick-sort', 'heap-sort'] as const
type ExpandedSort = (typeof expandedSortIds)[number]
export type Range = readonly [number, number]
export type SortView = {
  stack?: readonly Range[]
  pivot?: Item
  heapSize?: number
  held?: { item: Item; position: number }
  merge?: { left: readonly Item[]; right: readonly Item[]; leftIndex: number; rightIndex: number }
}
type SortOperations = {
  read(index: number): Item
  compare(a: Item, b: Item, line: number, indices: number[]): number
  swap(a: number, b: number, line: number): void
  write(index: number, item: Item, line: number, details: string): void
  focus(phase: string, range: Range | null, view: SortView): void
  mark(
    kind: 'selection' | 'bounds' | 'call' | 'return',
    line: number,
    explanation: string,
    indices?: number[],
  ): void
  settle(index: number): void
}

export function runExpandedSort(id: ExpandedSort, length: number, ops: SortOperations) {
  const { read, compare, swap, write, focus, mark, settle } = ops
  const stack: Range[] = []

  function mergeSort(lo: number, hi: number) {
    if (lo >= hi) return
    stack.push([lo, hi])
    const mid = lo + Math.floor((hi - lo) / 2)
    focus(`Split indices ${lo}–${hi}`, [lo, hi], { stack: stack.slice() })
    mark('call', 1, `Split at ${mid}. Sort the two halves before merging.`)
    mergeSort(lo, mid)
    mergeSort(mid + 1, hi)
    const left = Array.from({ length: mid - lo + 1 }, (_, index) => read(lo + index))
    const right = Array.from({ length: hi - mid }, (_, index) => read(mid + 1 + index))
    let a = 0
    let b = 0
    function showBuffers() {
      focus(`Merge indices ${lo}–${hi}`, [lo, hi], {
        stack: stack.slice(),
        merge: { left, right, leftIndex: a, rightIndex: b },
      })
    }
    showBuffers()
    mark('selection', 3, 'Copy both sorted halves into temporary buffers.')
    for (let position = lo; position <= hi; position++) {
      const useLeft =
        b >= right.length || (a < left.length && compare(left[a]!, right[b]!, 4, [position]) <= 0)
      const item = useLeft ? left[a++]! : right[b++]!
      showBuffers()
      write(
        position,
        item,
        5,
        `Write ${item.value} from the ${useLeft ? 'left' : 'right'} buffer to index ${position}.`,
      )
    }
    stack.pop()
    focus('Merge complete for this range', [lo, hi], { stack: stack.slice() })
    mark('return', 6, `Indices ${lo}–${hi} are sorted within this range.`)
  }

  function quickSort(lo: number, hi: number) {
    if (lo > hi) return
    if (lo === hi) {
      settle(lo)
      return
    }
    stack.push([lo, hi])
    const pivot = read(hi)
    const partition = () =>
      focus(`Partition around ${pivot.value}`, [lo, hi], { stack: stack.slice(), pivot })
    partition()
    mark('call', 1, `Use the last item in indices ${lo}–${hi} as the pivot.`, [hi])
    let boundary = lo
    for (let cursor = lo; cursor < hi; cursor++) {
      if (compare(read(cursor), pivot, 2, [cursor, hi]) < 0) {
        if (cursor !== boundary) swap(boundary, cursor, 3)
        boundary++
        mark(
          'bounds',
          3,
          `Values from ${lo} up to, but excluding, ${boundary} are smaller than the pivot.`,
          [cursor],
        )
      }
    }
    if (boundary !== hi) swap(boundary, hi, 4)
    settle(boundary)
    mark('selection', 4, `Pivot ${pivot.value} is final at index ${boundary}.`, [boundary])
    quickSort(lo, boundary - 1)
    quickSort(boundary + 1, hi)
    stack.pop()
    focus('Return from partition', [lo, hi], { stack: stack.slice() })
    mark('return', 5, `Both sides of pivot index ${boundary} have finished.`)
  }

  function siftDown(root: number, size: number) {
    while (2 * root + 1 < size) {
      let largest = root
      const left = 2 * root + 1
      const right = left + 1
      if (compare(read(left), read(largest), 2, [left, largest]) > 0) largest = left
      if (right < size && compare(read(right), read(largest), 2, [right, largest]) > 0)
        largest = right
      if (largest === root) return
      swap(root, largest, 3)
      root = largest
    }
  }

  if (id === 'merge-sort') {
    mergeSort(0, length - 1)
    return 7
  }
  if (id === 'quick-sort') {
    quickSort(0, length - 1)
    return 6
  }
  focus('Build the max heap', length ? [0, length - 1] : null, { heapSize: length })
  for (let root = Math.floor(length / 2) - 1; root >= 0; root--) {
    mark('selection', 1, `Restore the max-heap property below index ${root}.`, [root])
    siftDown(root, length)
  }
  for (let end = length - 1; end > 0; end--) {
    focus('Move the maximum to the sorted suffix', [0, end], { heapSize: end + 1 })
    swap(0, end, 4)
    settle(end)
    focus('Restore the smaller heap', [0, end - 1], { heapSize: end })
    mark('bounds', 5, `Index ${end} leaves the heap. Repair the remaining heap from the root.`, [
      end,
    ])
    siftDown(0, end)
  }
  return 6
}
