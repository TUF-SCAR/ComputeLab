import { integer, MAX_VALUE, parseInteger, record } from './inputs'

export const MAX_VERTICES = 20
export const MAX_EDGES = 40
export const graphIds = [
  'breadth-first-search',
  'depth-first-search',
  'dijkstra-shortest-path',
] as const
export type GraphId = (typeof graphIds)[number]
export type Edge = { from: string; to: string; weight: number }
export type GraphInput = {
  vertices: string[]
  edges: Edge[]
  directed: boolean
  start: string
  destination: string
}
const label = /^[A-Za-z][A-Za-z0-9_-]{0,7}$/

export function isGraphId(id: string): id is GraphId {
  return graphIds.some((entry) => entry === id)
}

function vertexLabels(values: unknown): values is string[] {
  return (
    Array.isArray(values) &&
    values.length >= 1 &&
    values.length <= MAX_VERTICES &&
    Array.from(values).every((value) => typeof value === 'string' && label.test(value)) &&
    new Set(values).size === values.length
  )
}

export function validGraph(value: unknown): value is GraphInput {
  if (
    !record(value) ||
    Object.keys(value).length !== 5 ||
    !vertexLabels(value.vertices) ||
    !Array.isArray(value.edges) ||
    value.edges.length > MAX_EDGES ||
    typeof value.directed !== 'boolean' ||
    typeof value.start !== 'string' ||
    typeof value.destination !== 'string'
  )
    return false
  const vertices = new Set(value.vertices)
  const pairs = new Set<string>()
  if (!vertices.has(value.start) || !vertices.has(value.destination)) return false
  for (const edge of value.edges) {
    if (
      !record(edge) ||
      Object.keys(edge).length !== 3 ||
      typeof edge.from !== 'string' ||
      typeof edge.to !== 'string' ||
      !vertices.has(edge.from) ||
      !vertices.has(edge.to) ||
      edge.from === edge.to ||
      !integer(edge.weight, 0, MAX_VALUE)
    )
      return false
    const endpoints = value.directed ? [edge.from, edge.to] : [edge.from, edge.to].sort()
    const key = endpoints.join(':')
    if (pairs.has(key)) return false
    pairs.add(key)
  }
  return true
}

export function parseGraph(input: {
  vertices: string
  edges: string
  directed: boolean
  start: string
  destination: string
}) {
  if (input.vertices.length > 220 || input.edges.length > 2048)
    throw new Error('The graph input is too long.')
  const vertices = input.vertices.split(',').map((vertex) => vertex.trim())
  if (!vertexLabels(vertices))
    throw new Error(
      `Enter 1 to ${MAX_VERTICES} distinct vertex labels. Each starts with a letter and has up to 8 letters, digits, underscores or hyphens.`,
    )
  const lines = input.edges
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > MAX_EDGES) throw new Error(`Enter at most ${MAX_EDGES} edge lines.`)
  const edges = lines.map((line, i) => {
    const [from, to, weight, extra] = line.split(/\s+/)
    if (!from || !to || extra)
      throw new Error(`Edge ${i + 1} must contain two vertex labels and an optional weight.`)
    return {
      from,
      to,
      weight: weight === undefined ? 1 : parseInteger(weight, `Edge ${i + 1} weight`, 0, MAX_VALUE),
    }
  })
  const graph = {
    ...input,
    vertices,
    edges,
    start: input.start.trim(),
    destination: input.destination.trim() || input.start.trim(),
  }
  if (!vertices.includes(graph.start) || !vertices.includes(graph.destination)) {
    throw new Error('Start and destination must name vertices in the graph.')
  }
  if (!validGraph(graph))
    throw new Error(
      'Edges must connect two different listed vertices without duplicate connections.',
    )
  return graph
}

export const graphExamples: readonly { name: string; input: GraphInput }[] = [
  {
    name: 'Branches and a cycle',
    input: {
      vertices: ['A', 'B', 'C', 'D', 'E'],
      directed: false,
      start: 'A',
      destination: 'E',
      edges: [
        { from: 'A', to: 'B', weight: 1 },
        { from: 'A', to: 'C', weight: 1 },
        { from: 'B', to: 'D', weight: 1 },
        { from: 'D', to: 'E', weight: 1 },
        { from: 'A', to: 'E', weight: 1 },
      ],
    },
  },
  {
    name: 'Disconnected vertices',
    input: {
      vertices: ['A', 'B', 'C', 'D', 'E'],
      directed: false,
      start: 'A',
      destination: 'E',
      edges: [
        { from: 'A', to: 'B', weight: 1 },
        { from: 'B', to: 'C', weight: 3 },
        { from: 'D', to: 'E', weight: 0 },
      ],
    },
  },
  {
    name: 'Directed, weighted and zero-cost',
    input: {
      vertices: ['A', 'B', 'C', 'D', 'E'],
      directed: true,
      start: 'A',
      destination: 'D',
      edges: [
        { from: 'A', to: 'B', weight: 5 },
        { from: 'A', to: 'C', weight: 0 },
        { from: 'C', to: 'B', weight: 2 },
        { from: 'B', to: 'D', weight: 1 },
        { from: 'C', to: 'D', weight: 7 },
      ],
    },
  },
]
