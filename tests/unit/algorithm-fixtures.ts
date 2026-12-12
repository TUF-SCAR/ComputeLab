export function makeFixtures() {
  let seed = 24011
  return Array.from({ length: 36 }, (_, i) =>
    Array.from({ length: i % 33 }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return (seed % 19) - 9
    }),
  )
}

export function isSortedFixture(values: readonly number[]) {
  return values.slice(1).every((value, index) => values[index]! <= value)
}
