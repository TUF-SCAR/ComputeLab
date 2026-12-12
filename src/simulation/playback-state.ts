export const playbackSpeeds = [0.5, 1, 2, 4] as const
export type PlaybackSpeed = (typeof playbackSpeeds)[number]
export type PlaybackState = {
  step: number
  last: number
  playing: boolean
  speed: PlaybackSpeed
  revision: number
}
export type PlaybackAction =
  | { type: 'play' | 'pause' }
  | { type: 'seek'; step: number }
  | { type: 'move'; offset: number }
  | { type: 'speed'; speed: PlaybackSpeed }
  | { type: 'tick'; revision: number }

export function initialPlayback(last: number): PlaybackState {
  return { step: 0, last: Math.max(0, last), playing: false, speed: 1, revision: 0 }
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  const revision = state.revision + 1
  switch (action.type) {
    case 'play':
      return state.playing || state.step >= state.last
        ? state
        : { ...state, playing: true, revision }
    case 'pause':
      return state.playing ? { ...state, playing: false, revision } : state
    case 'speed':
      return { ...state, speed: action.speed, revision }
    case 'seek':
    case 'move': {
      const next = action.type === 'seek' ? action.step : state.step + action.offset
      if (!Number.isFinite(next)) return state
      return {
        ...state,
        step: Math.max(0, Math.min(state.last, Math.trunc(next))),
        playing: false,
        revision,
      }
    }
    case 'tick': {
      if (!state.playing || action.revision !== state.revision) return state
      const step = Math.min(state.last, state.step + 1)
      return { ...state, step, playing: step < state.last, revision }
    }
  }
}
