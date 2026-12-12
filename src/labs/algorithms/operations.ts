import { traceRecorder } from './trace'
import type { TraceStep } from './trace'

export type Operation = { id: string; index?: number; value?: number }
export type OperationSpec = { id: string; label: string; index?: boolean; value?: boolean }
export type OperationEvent =
  | 'initial'
  | 'read'
  | 'comparison'
  | 'write'
  | 'shift'
  | 'insert'
  | 'remove'
  | 'link'
  | 'head'
  | 'bounds'
  | 'swap'
  | 'visit'
  | 'complete'
type View<State> = { structure: State; active: readonly number[] }
export type OperationResult<State> = {
  state: State
  steps: readonly TraceStep<View<State>, OperationEvent>[]
  message: string
  output?: number | number[]
}

export function recordOperation<State>(snapshot: () => State, label: string) {
  let active: readonly number[] = []
  const trace = traceRecorder<View<State>, OperationEvent>(() => ({
    structure: snapshot(),
    active,
  }))
  trace.emit('initial', 0, `Before ${label.toLowerCase()}.`)
  return {
    emit(kind: OperationEvent, line: number, explanation: string, marked: readonly number[] = []) {
      active = marked
      trace.emit(kind, line, explanation)
    },
    finish(message: string, output?: number | number[]): OperationResult<State> {
      active = []
      trace.emit('complete', 4, message)
      return { state: snapshot(), steps: trace.steps, message, output }
    },
  }
}
