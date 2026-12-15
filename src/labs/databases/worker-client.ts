import { RUN_DEADLINE, START_DEADLINE } from './protocol'
import type { Command, Response } from './protocol'

export class SqlWorkerClient {
  private nextId = 0
  private pending:
    | {
        id: number
        timer: ReturnType<typeof setTimeout>
        resolve: (value: Response) => void
        reject: (reason: Error) => void
      }
    | undefined
  closed = false

  constructor(
    private readonly worker: Worker = new Worker(new URL('./sql-worker.ts', import.meta.url), {
      type: 'module',
    }),
  ) {
    worker.onmessage = ({ data }: MessageEvent<Response>) => {
      const request = this.pending
      if (!request || data?.id !== request.id || this.closed) return
      clearTimeout(request.timer)
      this.pending = undefined
      request.resolve(data)
    }
    worker.onerror = () => this.dispose(new Error('The SQLite worker became unavailable.'))
    worker.onmessageerror = () =>
      this.dispose(new Error('The SQLite worker could not deliver its response.'))
  }

  send(command: Command) {
    if (this.closed || this.pending)
      return Promise.reject(new Error('The SQLite worker is unavailable or busy.'))
    const id = ++this.nextId
    return new Promise<Response>((resolve, reject) => {
      const timeout = command.kind === 'reset' ? START_DEADLINE : RUN_DEADLINE
      const timer = setTimeout(
        () => this.dispose(new Error('SQLite exceeded the execution deadline.')),
        timeout,
      )
      this.pending = { id, timer, resolve, reject }
      try {
        this.worker.postMessage({ ...command, id })
      } catch {
        this.dispose(new Error('The SQLite request could not be sent.'))
      }
    })
  }

  dispose(reason = new Error('SQLite execution stopped.')) {
    if (this.closed) return
    this.closed = true
    this.worker.terminate()
    const request = this.pending
    this.pending = undefined
    if (request) {
      clearTimeout(request.timer)
      request.reject(reason)
    }
  }
}
