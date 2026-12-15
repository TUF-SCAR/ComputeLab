import initSqlJs from 'sql.js/dist/sql-wasm-browser.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url&no-inline'
import { SqlEngine } from './engine'
import { validRequest } from './protocol'
import type { Request, Response } from './protocol'

let engine: Promise<SqlEngine> | undefined

async function handle(request: Request): Promise<Response> {
  const { id } = request
  try {
    engine ??= initSqlJs({ locateFile: () => wasmUrl }).then((runtime) => new SqlEngine(runtime))
    const db = await engine
    if (request.kind === 'reset') return { id, kind: 'ready', ...db.reset() }
    if (request.kind === 'inspect')
      return { id, kind: 'inspected', table: request.table, result: db.inspect(request.table) }
    return { id, kind: 'ran', ...db.run(request.sql, request.lesson, request.rollback) }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'SQLite could not process the request.'
    return { id, kind: 'error', message: message.slice(0, 1200) }
  }
}

self.onmessage = (event: MessageEvent<unknown>) => {
  if (!validRequest(event.data)) return
  void handle(event.data).then((response) => self.postMessage(response))
}
