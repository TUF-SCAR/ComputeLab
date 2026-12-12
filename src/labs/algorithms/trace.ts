export const MAX_EVENTS = 5_000

export type TraceStep<State, Kind extends string = string> = {
  readonly state: State
  readonly kind: Kind
  readonly line: number
  readonly explanation: string
}

export function traceRecorder<State, Kind extends string>(
  snapshot: () => State,
  maxEvents = MAX_EVENTS,
) {
  const steps: TraceStep<State, Kind>[] = []
  return {
    steps,
    emit(kind: Kind, line: number, explanation: string) {
      if (steps.length >= maxEvents) {
        throw new Error(`This run exceeded ${maxEvents} trace frames. Try a smaller input.`)
      }
      steps.push({ state: snapshot(), kind, line, explanation })
    },
  }
}
