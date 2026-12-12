import { expect, it } from 'vitest'
import { initialPlayback, playbackReducer } from '../../src/simulation/playback-state'

it('clamps manual steps and seeks to exact positions', () => {
  let state = initialPlayback(12)
  state = playbackReducer(state, { type: 'move', offset: -1 })
  expect(state.step).toBe(0)
  for (const [requested, actual] of [
    [9, 9],
    [2, 2],
    [11, 11],
    [99, 12],
    [-3, 0],
  ]) {
    state = playbackReducer(state, { type: 'seek', step: requested! })
    expect(state.step).toBe(actual)
    expect(state.playing).toBe(false)
  }
})

it('drops stale ticks after pause, speed changes, reset and resume', () => {
  let state = playbackReducer(initialPlayback(2), { type: 'play' })
  const first = state.revision
  state = playbackReducer(state, { type: 'speed', speed: 4 })
  expect(playbackReducer(state, { type: 'tick', revision: first })).toBe(state)
  state = playbackReducer(state, { type: 'tick', revision: state.revision })
  expect(state.step).toBe(1)
  state = playbackReducer(state, { type: 'pause' })
  expect(playbackReducer(state, { type: 'tick', revision: state.revision - 1 })).toBe(state)
  state = playbackReducer(state, { type: 'play' })
  state = playbackReducer(state, { type: 'tick', revision: state.revision })
  expect(state).toMatchObject({ step: 2, playing: false, speed: 4 })
  expect(playbackReducer(state, { type: 'play' })).toBe(state)
  expect(playbackReducer(state, { type: 'seek', step: 0 })).toMatchObject({
    step: 0,
    playing: false,
  })
})
