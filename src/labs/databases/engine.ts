import type { Database, SqlJs, SqlValue } from 'sql.js'
import { isSqlLesson } from './catalog'
import { sqlLessons } from './lessons'
import { validateStatement } from './policy'
import { DATABASE_BYTES, RESULT_BYTES, RESULT_ROWS, sizeOf } from './protocol'
import type { Outcome, SchemaTable, SqlCell, TableResult, WalkthroughStep } from './protocol'
import { seedSql } from './seed'

function asCell(value: SqlValue): SqlCell {
  if (value instanceof Uint8Array) return `[BLOB ${value.byteLength} bytes]`
  if (typeof value === 'bigint') {
    const number = Number(value)
    return Number.isSafeInteger(number) ? number : String(value)
  }
  return value
}

function capture(db: Database, sql: string, budget = { left: RESULT_BYTES }) {
  const statement = db.prepare(sql)
  try {
    const columns = statement.getColumnNames()
    const rows: SqlCell[][] = []
    budget.left -= sizeOf(JSON.stringify(columns))
    if (budget.left < 0) throw new Error('Result column labels are too large.')
    while (statement.step()) {
      if (rows.length === RESULT_ROWS) return { columns, rows, truncated: true }
      const row = statement.get(null, { useBigInt: true }).map(asCell)
      budget.left -= sizeOf(JSON.stringify(row)) + 1
      if (budget.left < 0) {
        budget.left = 0
        return { columns, rows, truncated: true }
      }
      rows.push(row)
    }
    return { columns, rows, truncated: false }
  } finally {
    statement.free()
  }
}

function identifier(value: string) {
  return '"' + value.replaceAll('"', '""') + '"'
}

const sqliteHeapBytes = 16 * 1024 * 1024

function schema(db: Database): SchemaTable[] {
  const tables = capture(
    db,
    `SELECT name
FROM sqlite_schema
WHERE type = 'table' AND name NOT GLOB 'sqlite_*'
ORDER BY name;`,
  ).rows
  if (tables.length > 24) throw new Error('This database can contain at most 24 tables.')
  return tables.map(([value]) => {
    const name = String(value)
    if (name.length > 128) throw new Error('Use table names of at most 128 characters.')
    const columns = capture(db, `PRAGMA table_info(${identifier(name)});`).rows
    const foreignKeys = capture(db, `PRAGMA foreign_key_list(${identifier(name)});`).rows
    if (columns.length > 32 || foreignKeys.length > 32)
      throw new Error('Use at most 32 columns and 32 foreign-key columns per table.')
    return {
      name,
      columns: columns.map(([, column, type, required, , pk]) => ({
        name: String(column),
        type: String(type),
        required: Number(required) === 1,
        primaryKey: Number(pk),
      })),
      foreignKeys: foreignKeys.map(([, , table, from, to]) => ({
        from: String(from),
        table: String(table),
        column: to == null ? null : String(to),
      })),
    }
  })
}

function bounded<T>(message: T): T {
  if (sizeOf(JSON.stringify(message)) > RESULT_BYTES) throw new Error('The response exceeds 1 MiB.')
  return message
}

function canonical(sql: string) {
  return sql.trim().replace(/;$/, '').trimEnd()
}

export class SqlEngine {
  private image: Uint8Array | undefined

  constructor(private readonly runtime: SqlJs) {}

  private withDatabase<T>(image: Uint8Array | undefined, action: (db: Database) => T): T {
    const db = new this.runtime.Database(image)
    try {
      db.run('PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF; PRAGMA temp_store = MEMORY;')
      const heapLimit = Number(
        capture(db, `PRAGMA hard_heap_limit = ${sqliteHeapBytes};`).rows[0]?.[0],
      )
      if (!(heapLimit > 0 && heapLimit <= sqliteHeapBytes))
        throw new Error('This SQLite build could not set the lab memory limit.')
      const pageSize = Number(capture(db, 'PRAGMA page_size;').rows[0]?.[0])
      db.run(`PRAGMA max_page_count = ${Math.floor(DATABASE_BYTES / pageSize)};`)
      return action(db)
    } finally {
      db.close()
    }
  }

  reset() {
    const { image, ...message } = this.withDatabase(undefined, (db) => {
      db.run(seedSql)
      const version = String(capture(db, 'SELECT sqlite_version();').rows[0]?.[0])
      const tables = schema(db)
      return { version, schema: tables, image: db.export() }
    })
    this.image = image
    return message
  }

  inspect(table: string): TableResult {
    return this.withDatabase(this.image, (db) => {
      if (!schema(db).some((entry) => entry.name === table)) throw new Error('Unknown table.')
      return bounded(capture(db, `SELECT * FROM ${identifier(table)};`))
    })
  }

  run(sql: string, lessonId: string, rollback = false) {
    return this.withDatabase(this.image, (db) => {
      const operation = validateStatement(db, sql)
      if (rollback && !operation.affectsRows)
        throw new Error('Choose INSERT, UPDATE or DELETE for a rollback trial.')
      const lesson = isSqlLesson(lessonId) ? sqlLessons[lessonId] : undefined
      const guided = lesson && canonical(lesson.sql) === canonical(sql) ? lesson : undefined
      // Reserve space for schema metadata and the response envelope.
      const budget = { left: RESULT_BYTES - 48 * 1024 }
      const walkthrough: WalkthroughStep[] = []
      let result: TableResult | null = null
      let affected: number | null = null
      let plan: TableResult | null = null
      if (operation.read) {
        result = capture(db, sql, budget)
        if (budget.left > 1024) plan = capture(db, 'EXPLAIN QUERY PLAN ' + sql, budget)
      } else {
        if (rollback) db.run('BEGIN;')
        db.run(sql)
        if (operation.affectsRows) affected = db.getRowsModified()
        if (guided?.verify) result = capture(db, guided.verify, budget)
        if (rollback) db.run('ROLLBACK;')
      }

      if (guided && operation.read && result && !result.truncated) {
        for (const step of guided.stages ?? []) {
          if (budget.left <= 1024) break
          walkthrough.push({ title: step.title, result: capture(db, step.sql, budget) })
        }
        if (walkthrough.length > 0) walkthrough.push({ title: 'Final query result', result })
      }
      const outcome: Outcome = {
        result,
        affected,
        plan,
        walkthrough,
        rolledBack: rollback,
        checkpoint: Boolean(
          !rollback &&
          guided &&
          result &&
          !result.truncated &&
          JSON.stringify(result.rows) === JSON.stringify(guided.expected),
        ),
      }
      const response = bounded({ outcome, schema: schema(db) })
      if (!operation.read && !rollback) {
        const next = db.export()
        if (next.byteLength > DATABASE_BYTES) throw new Error('The database would exceed 1 MiB.')
        this.image = next
      }
      return response
    })
  }
}
