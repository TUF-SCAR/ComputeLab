import type { Database } from 'sql.js'
import { validSql } from './protocol'

const editable = new Set([
  'INSERT',
  'UPDATE',
  'DELETE',
  'CREATE TABLE',
  'CREATE INDEX',
  'ALTER TABLE',
  'DROP TABLE',
  'DROP INDEX',
])
const virtualOperations = new Set([
  'VBegin',
  'VCheck',
  'VColumn',
  'VCreate',
  'VDestroy',
  'VFilter',
  'VNext',
  'VOpen',
  'VRename',
  'VUpdate',
  'Vacuum',
])
const sqlFunctions = new Set([
  'abs',
  'avg',
  'coalesce',
  'count',
  'glob',
  'ifnull',
  'instr',
  'length',
  'like',
  'lower',
  'ltrim',
  'max',
  'min',
  'nullif',
  'round',
  'rtrim',
  'substr',
  'substring',
  'sum',
  'total',
  'trim',
  'typeof',
  'upper',
])
// SQLite's own schema-edit helpers, reached while compiling ALTER TABLE.
const renameFunctions = new Set([
  'sqlite_rename_table',
  'sqlite_rename_column',
  'sqlite_rename_test',
  'sqlite_rename_quotefix',
  'sqlite_drop_column',
  'printf',
])

// Tokenize boundaries only. SQLite parses and compiles the statement below.
function classify(sql: string) {
  if (!validSql(sql)) throw new Error('SQL must fit within 8 KiB and contain no NUL characters.')
  const tokens =
    /\s+|--[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|[A-Za-z_][A-Za-z_0-9]*|[\s\S]/gy
  const head: string[] = []
  let ended = false
  let returning = false
  for (const match of sql.matchAll(tokens)) {
    const token = match[0]
    if (!token.trim() || token.startsWith('--') || token.startsWith('/*')) continue
    if (ended) throw new Error('Run one SQL statement at a time.')
    if (token === ';') ended = true
    else {
      const word = token.toUpperCase()
      if (head.length < 2) head.push(word)
      if (word === 'RETURNING') returning = true
    }
  }
  if (!head.length) throw new Error('Enter a SQL statement.')
  const first = head[0]!
  const family = ['CREATE', 'ALTER', 'DROP'].includes(first) ? head.join(' ') : first
  if (first !== 'SELECT' && !editable.has(family))
    throw new Error('Use SELECT, INSERT, UPDATE, DELETE, or a supported table or index statement.')
  if (first !== 'SELECT' && returning)
    throw new Error('Inspect the edited table after an edit. This lab does not support RETURNING.')
  return {
    read: first === 'SELECT',
    affectsRows: ['INSERT', 'UPDATE', 'DELETE'].includes(first),
    family,
  }
}

export function validateStatement(db: Database, sql: string) {
  const operation = classify(sql)
  const program = db.prepare('EXPLAIN ' + sql)
  try {
    let instructions = 0
    while (program.step()) {
      if (++instructions > 5000) throw new Error('This statement is too complex for the lab.')
      const [, opcode, , , , operand] = program.get()
      if (typeof opcode !== 'string') throw new Error('Unexpected SQLite instruction.')
      if (virtualOperations.has(opcode))
        throw new Error('Virtual tables and external resources are outside the lab’s SQL subset.')
      if (/^(Function\d*|PureFunc|Agg(Step\d*|Final|Value|Inverse))$/.test(opcode)) {
        const name = String(operand).split('(')[0]!
        const schemaHelper = operation.family === 'ALTER TABLE' && renameFunctions.has(name)
        if (!sqlFunctions.has(name) && !schemaHelper)
          throw new Error(`The SQLite function ${name} is outside the lab’s supported subset.`)
      }
    }
    return operation
  } finally {
    program.free()
  }
}
