export const MAX_ITEMS = 32
export const MAX_VALUE = 999

export type ArrayInput = { values: number[]; target: number }

export function integer(value: unknown, min = -MAX_VALUE, max = MAX_VALUE): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function validValues(values: unknown, max = MAX_ITEMS): values is number[] {
  return (
    Array.isArray(values) &&
    values.length <= max &&
    Array.from(values).every((value) => integer(value))
  )
}

export function validArrayInput(value: unknown): value is ArrayInput {
  return (
    record(value) &&
    Object.keys(value).length === 2 &&
    validValues(value.values) &&
    integer(value.target)
  )
}

export function ascending(values: readonly number[]) {
  return values.every((value, index) => index === 0 || value >= values[index - 1]!)
}

export function validBinaryInput(value: unknown): value is ArrayInput {
  return validArrayInput(value) && ascending(value.values)
}

export function parseInteger(text: string, label: string, min = -MAX_VALUE, max = MAX_VALUE) {
  const cleaned = text.trim()
  const value = Number(cleaned)
  if (!/^[+-]?\d+$/.test(cleaned) || !integer(value, min, max)) {
    throw new Error(`${label} must be a whole number from ${min} to ${max}.`)
  }
  return value
}

export function parseValues(text: string) {
  if (!text.trim()) return []
  const parts = text.split(',')
  if (parts.length > MAX_ITEMS) throw new Error(`Enter at most ${MAX_ITEMS} values.`)
  return parts.map((part, index) => parseInteger(part, `Value ${index + 1}`))
}
