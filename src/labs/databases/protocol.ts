export const SEED_VERSION = 1
export const SQL_BYTES = 8 * 1024
export const RESULT_ROWS = 250
export const RESULT_BYTES = 1024 * 1024
export const DATABASE_BYTES = 1024 * 1024
export const RUN_DEADLINE = 1800
export const START_DEADLINE = 12_000

const encoder = new TextEncoder()
export function sizeOf(text: string) {
  return encoder.encode(text).byteLength
}

export type Configuration = { seedVersion: typeof SEED_VERSION; sql: string }

export function validSql(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= SQL_BYTES &&
    !value.includes('\0') &&
    sizeOf(value) <= SQL_BYTES
  )
}

export function validConfiguration(value: unknown): value is Configuration {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Record<string, unknown>
  return (
    Object.keys(candidate).length === 2 &&
    candidate.seedVersion === SEED_VERSION &&
    validSql(candidate.sql)
  )
}

export type SqlCell = string | number | null
export type TableResult = { columns: string[]; rows: SqlCell[][]; truncated: boolean }
export type SchemaTable = {
  name: string
  columns: { name: string; type: string; primaryKey: number; required: boolean }[]
  foreignKeys: { from: string; table: string; column: string | null }[]
}
export type WalkthroughStep = { title: string; result: TableResult }
export type Outcome = {
  result: TableResult | null
  affected: number | null
  plan: TableResult | null
  walkthrough: WalkthroughStep[]
  checkpoint: boolean
  rolledBack: boolean
}

export type Command =
  | { kind: 'reset' }
  | { kind: 'inspect'; table: string }
  | { kind: 'run'; sql: string; lesson: string; rollback?: boolean }
export type Request = Command & { id: number }

export type Response = { id: number } & (
  | { kind: 'ready'; version: string; schema: SchemaTable[] }
  | { kind: 'inspected'; table: string; result: TableResult }
  | { kind: 'ran'; outcome: Outcome; schema: SchemaTable[] }
  | { kind: 'error'; message: string }
)

export function validRequest(value: unknown): value is Request {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const input = value as Record<string, unknown>
  if (typeof input.id !== 'number' || !Number.isSafeInteger(input.id) || input.id < 1) return false
  const count = Object.keys(input).length
  if (input.kind === 'reset') return count === 2
  if (input.kind === 'inspect')
    return count === 3 && typeof input.table === 'string' && input.table.length <= 128
  return (
    input.kind === 'run' &&
    (count === 4 || (count === 5 && typeof input.rollback === 'boolean')) &&
    (input.rollback === undefined || typeof input.rollback === 'boolean') &&
    validSql(input.sql) &&
    typeof input.lesson === 'string' &&
    /^[a-z-]{1,48}$/.test(input.lesson)
  )
}
