import { useId } from 'react'
import type { GraphInput } from './graph-input'
import type { GraphState } from './graph-engine'

type Point = { x: number; y: number }
type Layout = 'circle' | 'grid'

export function GraphDiagram({
  input,
  state,
  layout,
  weighted,
}: {
  input: GraphInput
  state: GraphState
  layout: Layout
  weighted: boolean
}) {
  const arrow = useId()
  const vertices = input.vertices.slice().sort()
  const width = 440
  const height = 360
  const points = new Map(
    vertices.map((vertex, index) => {
      const angle = (index / vertices.length) * 2 * Math.PI - Math.PI / 2
      const point: Point =
        layout === 'circle'
          ? {
              x: width / 2 + (vertices.length === 1 ? 0 : Math.cos(angle) * 175),
              y: height / 2 + (vertices.length === 1 ? 0 : Math.sin(angle) * 137),
            }
          : { x: 48 + (index % 5) * 85, y: 42 + Math.floor(index / 5) * 79 }
      return [vertex, point]
    }),
  )
  const directedPairs = new Set(input.edges.map((edge) => `${edge.from}:${edge.to}`))

  return (
    <div className="lab-diagram" role="region" aria-label="Graph diagram" tabIndex={0}>
      <svg aria-hidden="true" width={width} height={height}>
        <defs>
          <marker
            id={arrow}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted)" />
          </marker>
        </defs>
        {input.edges.map((edge) => {
          const from = points.get(edge.from)!
          const to = points.get(edge.to)!
          const length = Math.hypot(to.x - from.x, to.y - from.y)
          const dx = (to.x - from.x) / length
          const dy = (to.y - from.y) / length
          const offset = input.directed && directedPairs.has(`${edge.to}:${edge.from}`) ? 24 : 0
          const mid = { x: (from.x + to.x) / 2 - dy * offset, y: (from.y + to.y) / 2 + dx * offset }
          const active =
            state.edge &&
            ((state.edge.from === edge.from && state.edge.to === edge.to) ||
              (!input.directed && state.edge.from === edge.to && state.edge.to === edge.from))
          return (
            <g key={`${edge.from}:${edge.to}`}>
              <path
                className="lab-edge"
                data-highlighted={Boolean(active)}
                fill="none"
                markerEnd={input.directed ? `url(#${arrow})` : undefined}
                d={`M ${from.x + dx * 18} ${from.y + dy * 18} Q ${mid.x} ${mid.y} ${to.x - dx * 20} ${to.y - dy * 20}`}
              />
              {weighted && (
                <text className="lab-edge-label" x={mid.x} y={mid.y - 4} textAnchor="middle">
                  {edge.weight}
                </text>
              )}
            </g>
          )
        })}
        {vertices.map((vertex) => {
          const point = points.get(vertex)!
          return (
            <g
              key={vertex}
              className="lab-node"
              data-active={state.current === vertex}
              data-visited={state.discovered.includes(vertex)}
            >
              <circle cx={point.x} cy={point.y} r={18} />
              <text
                x={point.x}
                y={point.y}
                textAnchor="middle"
                dominantBaseline="central"
                textLength={vertex.length > 4 ? 30 : undefined}
                lengthAdjust="spacingAndGlyphs"
              >
                {vertex}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
