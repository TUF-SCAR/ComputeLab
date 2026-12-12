import { validGraph } from './graph-input'
import type { Edge, GraphId, GraphInput } from './graph-input'
import { traceRecorder } from './trace'

type Kind =
  'initial' | 'enqueue' | 'dequeue' | 'push' | 'pop' | 'visit' | 'inspect' | 'relax' | 'complete'
export type GraphState = {
  current: string | null
  edge: Edge | null
  order: readonly string[]
  discovered: readonly string[]
  finalized: readonly string[]
  frontier: readonly string[]
  distances: Readonly<Record<string, number | null>>
  previous: Readonly<Record<string, string | null>>
}

export function runGraph(id: GraphId, input: GraphInput, maxEvents?: number) {
  if (!validGraph(input))
    throw new Error(
      'The graph configuration is invalid. Edges require nonnegative integer weights.',
    )
  const vertices = input.vertices.slice().sort()
  const adjacency = new Map(vertices.map((vertex) => [vertex, [] as Edge[]]))
  for (const edge of input.edges) {
    adjacency.get(edge.from)!.push({ ...edge })
    if (!input.directed)
      adjacency.get(edge.to)!.push({ from: edge.to, to: edge.from, weight: edge.weight })
  }
  for (const edges of adjacency.values())
    edges.sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0))

  const distances: Record<string, number | null> = Object.fromEntries(
    vertices.map((vertex) => [vertex, null]),
  )
  const previous: Record<string, string | null> = Object.fromEntries(
    vertices.map((vertex) => [vertex, null]),
  )
  const discovered = new Set<string>()
  const finalized = new Set<string>()
  const order: string[] = []
  let current: string | null = null
  let edge: Edge | null = null
  let frontier: readonly string[] = []
  const { emit, steps } = traceRecorder<GraphState, Kind>(
    () => ({
      current,
      edge,
      frontier: frontier.slice(),
      order: order.slice(),
      discovered: [...discovered],
      finalized: [...finalized],
      distances: { ...distances },
      previous: { ...previous },
    }),
    maxEvents,
  )

  emit(
    'initial',
    0,
    `Start at ${input.start}. When choosing between neighbors, inspect vertex labels in lexical order.`,
  )
  discovered.add(input.start)
  if (id === 'breadth-first-search') {
    const queue = [input.start]
    frontier = queue.slice()
    emit('enqueue', 1, `Enqueue ${input.start} and mark it discovered.`)
    for (let head = 0; head < queue.length; head++) {
      current = queue[head]!
      frontier = queue.slice(head + 1)
      edge = null
      order.push(current)
      finalized.add(current)
      emit('dequeue', 2, `Dequeue ${current} and visit it.`)
      for (const next of adjacency.get(current)!) {
        edge = next
        emit(
          'inspect',
          3,
          `Inspect ${next.from} → ${next.to}${discovered.has(next.to) ? '. Already discovered.' : '.'}`,
        )
        if (!discovered.has(next.to)) {
          discovered.add(next.to)
          previous[next.to] = current
          queue.push(next.to)
          frontier = queue.slice(head + 1)
          emit('enqueue', 4, `Discover ${next.to} and enqueue it at the back.`)
        }
      }
    }
  } else if (id === 'depth-first-search') {
    const stack = [{ vertex: input.start, next: 0 }]
    current = input.start
    order.push(input.start)
    frontier = [input.start]
    emit('push', 1, `Visit ${input.start} and push its traversal frame.`)
    while (stack.length) {
      const top = stack.at(-1)!
      current = top.vertex
      const next = adjacency.get(current)![top.next++]
      if (!next) {
        stack.pop()
        frontier = stack.map((frame) => frame.vertex)
        finalized.add(current)
        edge = null
        emit('pop', 4, `All neighbors of ${current} are handled. Pop its frame.`)
        continue
      }
      edge = next
      emit(
        'inspect',
        2,
        `Inspect ${next.from} → ${next.to}${discovered.has(next.to) ? '. Already discovered.' : '.'}`,
      )
      if (!discovered.has(next.to)) {
        discovered.add(next.to)
        previous[next.to] = current
        current = next.to
        order.push(current)
        stack.push({ vertex: current, next: 0 })
        frontier = stack.map((frame) => frame.vertex)
        emit('push', 3, `Visit ${current} and continue from its first neighbor.`)
      }
    }
  } else {
    distances[input.start] = 0
    const tentative = new Set([input.start])
    frontier = [input.start]
    emit(
      'enqueue',
      1,
      `Set distance to ${input.start} to 0. All other vertices are unreachable so far.`,
    )
    while (tentative.size) {
      const vertex = [...tentative].reduce((best, candidate) =>
        distances[candidate]! < distances[best]! ||
        (distances[candidate] === distances[best] && candidate < best)
          ? candidate
          : best,
      )
      current = vertex
      edge = null
      finalized.add(vertex)
      tentative.delete(vertex)
      order.push(vertex)
      frontier = [...tentative].sort()
      const distance = distances[vertex]!
      emit('visit', 2, `Finalize ${vertex} at distance ${distance}.`)
      for (const next of adjacency.get(vertex)!) {
        edge = next
        const old = distances[next.to]!
        const candidate = distance + next.weight
        emit(
          'inspect',
          3,
          finalized.has(next.to)
            ? `${next.to} is already finalized.`
            : `Try reaching ${next.to} via ${vertex} at cost ${distance} + ${next.weight} = ${candidate}.`,
        )
        if (finalized.has(next.to) || (old !== null && candidate >= old)) continue
        distances[next.to] = candidate
        previous[next.to] = vertex
        discovered.add(next.to)
        tentative.add(next.to)
        frontier = [...tentative].sort()
        emit('relax', 4, `Improve ${next.to} to ${candidate} with predecessor ${vertex}.`)
      }
    }
  }
  const cost = distances[input.destination] ?? null
  const path: string[] = []
  if (id === 'dijkstra-shortest-path' && cost !== null) {
    let pointer: string | null = input.destination
    while (pointer !== null) {
      path.push(pointer)
      pointer = previous[pointer] ?? null
    }
    path.reverse()
  }
  edge = null
  current = null
  const message =
    id === 'dijkstra-shortest-path'
      ? cost === null
        ? `${input.destination} is unreachable from ${input.start}.`
        : `Shortest path ${path.join(' → ')}. Distance ${cost}.`
      : `Visit order: ${order.join(' → ')}.`
  emit('complete', 5, message)
  return {
    steps,
    order: order.slice(),
    distances: { ...distances },
    previous: { ...previous },
    path,
    cost,
    message,
  }
}

export type GraphRun = ReturnType<typeof runGraph>
