import { integer, MAX_ITEMS, record, validValues } from './inputs'

export const linearIds = [
  'array',
  'singly-linked-list',
  'stack',
  'queue',
  'circular-queue',
  'deque',
] as const
export type LinearId = (typeof linearIds)[number]
export type LinearInput = { values: number[]; capacity?: number; front?: number }

export function isLinearId(id: string): id is LinearId {
  return linearIds.some((entry) => entry === id)
}

export function validLinearInput(kind: LinearId, value: unknown): value is LinearInput {
  if (!record(value) || !validValues(value.values)) return false
  if (kind !== 'circular-queue') return Object.keys(value).length === 1
  const { capacity, front } = value
  return (
    Object.keys(value).length === 3 &&
    integer(capacity, 1, MAX_ITEMS) &&
    integer(front, 0, capacity - 1) &&
    value.values.length <= capacity
  )
}

export function validHeapInput(value: unknown): value is LinearInput {
  return record(value) && Object.keys(value).length === 1 && validValues(value.values)
}

export function validBstInput(value: unknown): value is LinearInput {
  return validHeapInput(value) && new Set(value.values).size === value.values.length
}
