import { useEffect, useRef, useState } from 'react'
import type { Command, Outcome, SchemaTable, TableResult } from './protocol'
import { SqlWorkerClient } from './worker-client'

type View = {
  status: 'loading' | 'ready' | 'running' | 'completed' | 'error'
  version: string
  schema: SchemaTable[]
  notice?: string
  error?: string
  run?: { sql: string; outcome: Outcome }
  inspected?: { name: string; result: TableResult }
}
const initial: View = { status: 'loading', version: '', schema: [] }

export function useSqlWorker() {
  const [view, setView] = useState<View>(initial)
  const controller = useRef<{
    request: (command: Command) => void
    restart: (notice?: string) => void
  } | null>(null)

  useEffect(() => {
    let client: SqlWorkerClient | undefined
    let busy = false
    let active = true

    async function send(command: Command, notice?: string, recover = true) {
      const socket = client
      if (!socket || busy) return
      busy = true
      if (command.kind !== 'reset') {
        setView((previous) => ({
          ...previous,
          status: 'running',
          error: undefined,
          run: command.kind === 'run' ? undefined : previous.run,
        }))
      }
      try {
        const response = await socket.send(command)
        if (!active || socket !== client) return
        if (response.kind === 'error')
          return setView((previous) => ({ ...previous, status: 'error', error: response.message }))
        if (response.kind === 'ready')
          return setView({
            status: 'ready',
            version: response.version,
            schema: response.schema,
            notice,
          })
        if (response.kind === 'inspected')
          return setView((previous) => ({
            ...previous,
            status: 'completed',
            inspected: { name: response.table, result: response.result },
          }))
        if (command.kind === 'run') {
          setView((previous) => ({
            ...previous,
            status: 'completed',
            schema: response.schema,
            inspected: undefined,
            run: { sql: command.sql, outcome: response.outcome },
          }))
        }
      } catch (error) {
        if (!active || socket !== client) return
        const message = error instanceof Error ? error.message : 'The worker stopped.'
        if (recover && command.kind !== 'reset') {
          boot(message + ' The original database was restored.')
        } else {
          setView({ ...initial, status: 'error', error: message })
        }
      } finally {
        if (socket === client) busy = false
      }
    }

    function boot(notice?: string) {
      client?.dispose()
      busy = false
      setView({ ...initial, notice })
      try {
        client = new SqlWorkerClient()
        void send({ kind: 'reset' }, notice, false)
      } catch {
        setView({
          ...initial,
          status: 'error',
          error: 'This browser could not start the SQLite worker.',
        })
      }
    }

    controller.current = { restart: boot, request: (command) => void send(command) }
    boot()
    return () => {
      active = false
      controller.current = null
      client?.dispose()
    }
  }, [])

  return {
    view,
    busy: view.status === 'loading' || view.status === 'running',
    request: (command: Command) => controller.current?.request(command),
    restart: (notice?: string) => controller.current?.restart(notice),
  }
}
