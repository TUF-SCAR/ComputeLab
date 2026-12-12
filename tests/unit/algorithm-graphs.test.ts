import { expect, it } from 'vitest'
import { runGraph } from '../../src/labs/algorithms/graph-engine'
import { graphExamples, parseGraph, validGraph } from '../../src/labs/algorithms/graph-input'
import type { GraphInput } from '../../src/labs/algorithms/graph-input'

it('visits a cyclic graph in stable BFS and recursive DFS order regardless of input ordering', () => {
  const input = graphExamples[0]!.input
  expect(runGraph('breadth-first-search', input).order).toEqual(['A', 'B', 'C', 'E', 'D'])
  expect(runGraph('depth-first-search', input).order).toEqual(['A', 'B', 'D', 'E', 'C'])
  const permuted = {
    ...input,
    vertices: input.vertices.slice().reverse(),
    edges: input.edges.slice().reverse(),
  }
  expect(runGraph('breadth-first-search', permuted)).toEqual(
    runGraph('breadth-first-search', input),
  )
  expect(runGraph('depth-first-search', permuted)).toEqual(runGraph('depth-first-search', input))
  for (const id of ['breadth-first-search', 'depth-first-search'] as const) {
    expect(runGraph(id, graphExamples[1]!.input).order).toEqual(['A', 'B', 'C'])
  }
})

it('relaxes zero weights, reconstructs paths and resolves equal costs deterministically', () => {
  const input = graphExamples[2]!.input
  const run = runGraph('dijkstra-shortest-path', input)
  expect(run.cost).toBe(3)
  expect(run.path).toEqual(['A', 'C', 'B', 'D'])
  expect(run.previous).toEqual({ A: null, B: 'C', C: 'A', D: 'B', E: null })
  expect(run.distances).toEqual({ A: 0, B: 2, C: 0, D: 3, E: null })
  const tie: GraphInput = {
    ...input,
    edges: [
      { from: 'A', to: 'C', weight: 0 },
      { from: 'A', to: 'B', weight: 0 },
      { from: 'B', to: 'D', weight: 1 },
      { from: 'C', to: 'D', weight: 1 },
      { from: 'C', to: 'A', weight: 0 },
    ],
  }
  expect(runGraph('dijkstra-shortest-path', tie).path).toEqual(['A', 'B', 'D'])
  expect(runGraph('dijkstra-shortest-path', { ...input, destination: 'E' }).path).toEqual([])
  expect(runGraph('dijkstra-shortest-path', { ...input, destination: 'E' }).cost).toBeNull()
  expect(runGraph('dijkstra-shortest-path', { ...input, destination: 'A' }).path).toEqual(['A'])
})

it('enforces graph limits, valid endpoints, unique edges and nonnegative weights', () => {
  const sample = {
    vertices: 'A,B,C',
    edges: 'A B\nB C 0',
    start: 'A',
    destination: 'C',
    directed: false,
  }
  expect(parseGraph(sample).edges.map((edge) => edge.weight)).toEqual([1, 0])
  expect(() => parseGraph({ ...sample, edges: 'A B -1' })).toThrow(/0 to 999/)
  expect(() => parseGraph({ ...sample, edges: 'A Z' })).toThrow(/listed/)
  expect(() => parseGraph({ ...sample, edges: 'A B\nB A' })).toThrow(/duplicate/)
  expect(() => parseGraph({ ...sample, edges: 'A A' })).toThrow(/different/)
  expect(() => parseGraph({ ...sample, start: 'Z' })).toThrow(/start and destination/i)
  expect(() =>
    parseGraph({ ...sample, vertices: Array.from({ length: 21 }, (_, i) => 'v' + i).join(',') }),
  ).toThrow(/20/)
  expect(
    validGraph({
      ...graphExamples[0]!.input,
      edges: Array(41).fill({ from: 'A', to: 'B', weight: 1 }),
    }),
  ).toBe(false)
  expect(() =>
    runGraph('dijkstra-shortest-path', {
      ...graphExamples[0]!.input,
      edges: [{ from: 'A', to: 'B', weight: -2 }],
    }),
  ).toThrow(/nonnegative/i)
  expect(() => runGraph('breadth-first-search', graphExamples[0]!.input, 2)).toThrow(/trace frames/)
})

// A separate repeated-edge relaxation oracle for the shortest-path distances.
it('agrees with Bellman–Ford on seeded directed and undirected graphs', () => {
  let seed = 915
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0)
  const vertices = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  for (let trial = 0; trial < 40; trial++) {
    const directed = trial % 2 === 0
    const edges = vertices.flatMap((from, a) =>
      vertices.flatMap((to, b) =>
        a !== b && (directed || a < b) && random() % 5 < 2
          ? [{ from, to, weight: random() % 8 }]
          : [],
      ),
    )
    const graph = { vertices, edges, directed, start: 'A', destination: 'G' }
    const oracle = new Map(vertices.map((vertex) => [vertex, vertex === 'A' ? 0 : Infinity]))
    const directions = directed
      ? edges
      : edges.flatMap(({ from, to, weight }) => [
          { from, to, weight },
          { from: to, to: from, weight },
        ])
    for (let step = 1; step < vertices.length; step++)
      for (const { from, to, weight } of directions) {
        oracle.set(to, Math.min(oracle.get(to)!, oracle.get(from)! + weight))
      }
    const run = runGraph('dijkstra-shortest-path', graph)
    for (const [vertex, value] of oracle)
      expect(run.distances[vertex]).toBe(Number.isFinite(value) ? value : null)
    if (run.cost !== null) {
      expect(run.path[0]).toBe(graph.start)
      expect(run.path.at(-1)).toBe(graph.destination)
      expect(new Set(run.path).size).toBe(run.path.length)
      const cost = run.path
        .slice(1)
        .reduce(
          (sum, to, index) =>
            sum + directions.find((e) => e.from === run.path[index] && e.to === to)!.weight,
          0,
        )
      expect(cost).toBe(run.cost)
    }
  }
})
