import type { ReactNode } from 'react'

export interface PlaybackControls {
  playing: boolean
  step: number
  stepCount: number
  speed: number
  play(): void
  pause(): void
  next(): void
  previous(): void
  reset(): void
  seek(step: number): void
  setSpeed(speed: number): void
}

export interface Interaction<State, Input> {
  initial(input: Input): State
  dispose?(): void
}

export function ExperimentWorkspace({
  stage,
  instructions,
  controls,
  inspector,
}: {
  stage: ReactNode
  instructions: ReactNode
  controls?: ReactNode
  inspector?: ReactNode
}) {
  return (
    <div className="workspace">
      <div className="card">
        {stage}
        {controls && <div className="mt-4">{controls}</div>}
      </div>
      <aside className="card">
        {instructions}
        {inspector && <div className="mt-4">{inspector}</div>}
      </aside>
    </div>
  )
}
