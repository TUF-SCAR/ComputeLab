import { useEffect, useReducer } from 'react'
import { Button } from '../shared/ui'
import { initialPlayback, playbackReducer, playbackSpeeds } from './playback-state'
import type { PlaybackSpeed } from './playback-state'
import type { PlaybackControls } from './workspace'

// Mount each trace with a new key so timers and the cursor belong to one immutable run.
export function usePlayback(lastStep: number): PlaybackControls {
  const [state, dispatch] = useReducer(playbackReducer, lastStep, initialPlayback)
  useEffect(() => {
    if (!state.playing) return
    const timer = window.setTimeout(() => {
      if (document.hidden) dispatch({ type: 'pause' })
      else dispatch({ type: 'tick', revision: state.revision })
    }, 650 / state.speed)
    return () => window.clearTimeout(timer)
  }, [state.playing, state.revision, state.speed])

  useEffect(() => {
    const hide = () => {
      if (document.hidden) dispatch({ type: 'pause' })
    }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])

  return {
    playing: state.playing,
    step: state.step,
    stepCount: state.last,
    speed: state.speed,
    play: () => dispatch({ type: 'play' }),
    pause: () => dispatch({ type: 'pause' }),
    next: () => dispatch({ type: 'move', offset: 1 }),
    previous: () => dispatch({ type: 'move', offset: -1 }),
    reset: () => dispatch({ type: 'seek', step: 0 }),
    seek: (step) => dispatch({ type: 'seek', step }),
    setSpeed: (speed) => {
      if (playbackSpeeds.includes(speed as PlaybackSpeed))
        dispatch({ type: 'speed', speed: speed as PlaybackSpeed })
    },
  }
}

export function Playback({
  controls,
  onInteraction,
}: {
  controls: PlaybackControls
  onInteraction: () => void
}) {
  const { step, stepCount, playing } = controls
  const pausedAtStart = step === 0 && !playing
  const atEnd = step === stepCount
  function perform(run: () => void) {
    run()
    onInteraction()
  }

  return (
    <section className="form-stack" aria-label="Playback">
      <div className="lab-actions">
        <Button
          className="secondary"
          disabled={pausedAtStart}
          onClick={() => perform(() => controls.seek(0))}
        >
          Beginning
        </Button>
        <Button
          className="secondary"
          disabled={step === 0}
          onClick={() => perform(controls.previous)}
        >
          Previous step
        </Button>
        <Button
          disabled={atEnd && !playing}
          onClick={() => perform(playing ? controls.pause : controls.play)}
        >
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button className="secondary" disabled={atEnd} onClick={() => perform(controls.next)}>
          Next step
        </Button>
        <Button
          className="secondary"
          disabled={atEnd}
          onClick={() => perform(() => controls.seek(stepCount))}
        >
          End
        </Button>
        <Button
          className="secondary"
          disabled={pausedAtStart}
          onClick={() => perform(controls.reset)}
        >
          Reset playback
        </Button>
      </div>
      <div className="lab-timeline">
        <label className="field">
          Timeline
          <input
            type="range"
            min={0}
            max={stepCount}
            step={1}
            value={step}
            disabled={!stepCount}
            aria-valuetext={`Step ${step} of ${stepCount}`}
            onChange={(event) => perform(() => controls.seek(Number(event.target.value)))}
          />
        </label>
        <label className="field">
          Speed
          <select
            value={controls.speed}
            onChange={(event) => perform(() => controls.setSpeed(Number(event.target.value)))}
          >
            {playbackSpeeds.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
      </div>
      <p aria-live={playing ? 'off' : 'polite'}>
        Step {step} of {stepCount}
      </p>
    </section>
  )
}
