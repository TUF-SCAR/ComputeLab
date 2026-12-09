const idleAfterMs = 60_000

// The lab calls interact on meaningful input or playback activity and flushes at checkpoints.
export function createActivityClock(now: () => number = () => Date.now()) {
  let visible = true
  let lastInteraction: number | undefined
  let countedUntil = now()
  let accumulated = 0

  function count(time: number) {
    if (visible && lastInteraction !== undefined)
      accumulated += Math.max(0, Math.min(time, lastInteraction + idleAfterMs) - countedUntil)
    countedUntil = time
  }

  return {
    interact() {
      const time = now()
      count(time)
      if (visible) lastInteraction = time
    },
    setVisible(value: boolean) {
      count(now())
      visible = value
      if (!visible) lastInteraction = undefined
    },
    takeSeconds() {
      count(now())
      const seconds = Math.min(7200, Math.floor(accumulated / 1000))
      accumulated -= seconds * 1000
      return seconds
    },
  }
}
