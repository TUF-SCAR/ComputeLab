import { useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { Button } from '../../shared/ui'
import { signalAt } from './engine'
import type { Signals } from './engine'
import { MAX_X, MAX_Y, parts, pinKey, wireKey } from './model'
import type { Circuit, Component, PinRef } from './model'

function pinPosition(component: Component, pin: string, direction: 'input' | 'output') {
  const matches =
    direction === 'input' ? parts[component.type].inputs : parts[component.type].outputs
  return {
    x: component.x + (direction === 'input' ? 0 : 94),
    y: component.y + (matches.length === 1 ? 32 : 19 + matches.indexOf(pin) * 26),
  }
}

function GateShape({ type }: { type: Component['type'] }) {
  const bubble = type === 'nand' || type === 'nor' || type === 'xnor' || type === 'not'
  if (parts[type].category !== 'Gates') return <rect x="12" y="8" width="70" height="48" rx="6" />
  return (
    <>
      {type === 'and' || type === 'nand' ? (
        <path d="M 15 9 H 47 A 23 23 0 0 1 47 55 H 15 Z" />
      ) : type === 'not' ? (
        <path d="M 24 10 L 68 32 L 24 54 Z" />
      ) : (
        <path d="M 15 9 Q 52 6 72 32 Q 52 58 15 55 Q 32 32 15 9 Z" />
      )}
      {(type === 'xor' || type === 'xnor') && <path d="M 9 9 Q 26 32 9 55" fill="none" />}
      {bubble && <circle cx="76" cy="32" r="5" />}
    </>
  )
}

function coordinate(event: MouseEvent<SVGSVGElement>, width: number, height: number) {
  const bounds = event.currentTarget.getBoundingClientRect()
  const x = Math.round(((event.clientX - bounds.left) * width) / bounds.width - 47)
  const y = Math.round(((event.clientY - bounds.top) * height) / bounds.height - 32)
  return { x: Math.max(0, Math.min(MAX_X, x)), y: Math.max(20, Math.min(MAX_Y, y)) }
}

function press(event: KeyboardEvent<SVGGElement>, action: () => void) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  event.stopPropagation()
  action()
}

export function CircuitBoard({
  circuit,
  signals,
  selected,
  selectedWire,
  pending,
  moving,
  pick,
  chooseWire,
  choosePin,
  move,
}: {
  circuit: Circuit
  signals: Signals
  selected: string | null
  selectedWire: string | null
  pending: PinRef | null
  moving: boolean
  pick: (id: string) => void
  chooseWire: (key: string) => void
  choosePin: (pin: PinRef) => void
  move: (point: { x: number; y: number }) => void
}) {
  const [zoom, setZoom] = useState(1)
  const frame = useRef<HTMLDivElement>(null)
  const width = Math.max(640, ...circuit.components.map(({ x }) => x + 130))
  const height = Math.max(296, ...circuit.components.map(({ y }) => y + 90))
  const byId = new Map(circuit.components.map((component) => [component.id, component]))
  return (
    <section className="card form-stack circuit-board">
      <h2>Circuit board</h2>
      <div className="circuit-actions">
        <Button
          className="secondary"
          disabled={zoom <= 0.4}
          onClick={() => setZoom(Math.max(0.4, zoom - 0.2))}
        >
          Zoom out
        </Button>
        <Button
          className="secondary"
          disabled={zoom >= 1.8}
          onClick={() => setZoom(Math.min(1.8, zoom + 0.2))}
        >
          Zoom in
        </Button>
        <Button
          className="secondary"
          onClick={() => {
            if (frame.current) setZoom(Math.min(1, frame.current.clientWidth / width))
          }}
        >
          Fit board
        </Button>
      </div>
      <p>
        Click a component to inspect it. Click an output pin and then an input pin to wire them.
        Crossing wires are independent.
      </p>
      <div
        className="circuit-scroll"
        ref={frame}
        tabIndex={0}
        role="region"
        aria-label="Scrollable circuit diagram"
      >
        <svg
          className="circuit-svg"
          data-moving={moving}
          width={width * zoom}
          height={height * zoom}
          viewBox={`0 0 ${width} ${height}`}
          onClick={(event) => {
            if (moving) move(coordinate(event, width, height))
          }}
        >
          {circuit.wires.map((wire, index) => {
            const source = byId.get(wire.from.component)!
            const target = byId.get(wire.to.component)!
            const from = pinPosition(source, wire.from.pin, 'output')
            const to = pinPosition(target, wire.to.pin, 'input')
            const middle = (from.x + to.x) / 2 + ((index % 5) - 2) * 5
            const path = `M ${from.x} ${from.y} H ${middle} V ${to.y} H ${to.x}`
            const key = wireKey(wire)
            const value = signalAt(signals, wire.from)
            return (
              <g
                key={key}
                data-signal={value}
                data-selected={selectedWire === key}
                className="circuit-wire"
                role="button"
                tabIndex={0}
                aria-label={`Board wire ${source.label} ${wire.from.pin} to ${target.label} ${wire.to.pin}, ${value}`}
                onClick={(event) => {
                  event.stopPropagation()
                  chooseWire(key)
                }}
                onKeyDown={(event) => press(event, () => chooseWire(key))}
              >
                <path className="wire-hit" d={path} />
                <path className="wire-line" d={path} />
                <text x={middle + 4} y={(from.y + to.y) / 2 - 6}>
                  {value}
                </text>
              </g>
            )
          })}
          {circuit.components.map((component) => {
            const definition = parts[component.type]
            const reading = signalAt(signals, {
              component: component.id,
              pin: definition.outputs[0] ?? 'in',
            })
            return (
              <g key={component.id}>
                <g
                  className="circuit-part"
                  data-selected={selected === component.id}
                  data-signal={reading}
                  data-output={definition.category === 'Outputs'}
                  transform={`translate(${component.x} ${component.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect ${component.label}, ${definition.title}, value ${reading}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    pick(component.id)
                  }}
                  onKeyDown={(event) => press(event, () => pick(component.id))}
                >
                  <title>
                    {component.label} · {definition.title}
                  </title>
                  {definition.inputs.map((pin) => {
                    const { y } = pinPosition(component, pin, 'input')
                    return (
                      <line key={pin} x1="0" x2="31" y1={y - component.y} y2={y - component.y} />
                    )
                  })}
                  {definition.outputs.length > 0 && <line x1="62" x2="94" y1="32" y2="32" />}
                  <GateShape type={component.type} />
                  <text x="47" y="4" textAnchor="middle">
                    {component.label.length > 16
                      ? component.label.slice(0, 15) + '…'
                      : component.label}
                  </text>
                  <text x="43" y="37" textAnchor="middle">
                    {definition.category === 'Gates' ? definition.title : reading}
                  </text>
                </g>
                {(['input', 'output'] as const).flatMap((direction) =>
                  (direction === 'input' ? definition.inputs : definition.outputs).map((pin) => {
                    const ref = { component: component.id, pin }
                    const point = pinPosition(component, pin, direction)
                    const value = signalAt(signals, ref)
                    return (
                      <g
                        key={pin}
                        className="circuit-pin"
                        data-signal={value}
                        data-pending={!!pending && pinKey(pending) === pinKey(ref)}
                        role="button"
                        tabIndex={0}
                        aria-label={`Board pin ${component.label} ${pin} ${direction}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          choosePin(ref)
                        }}
                        onKeyDown={(event) => press(event, () => choosePin(ref))}
                      >
                        <circle cx={point.x} cy={point.y} r="14" className="pin-hit" />
                        <circle cx={point.x} cy={point.y} r="6" />
                        <text
                          x={point.x + (direction === 'input' ? -7 : 7)}
                          y={point.y - 8}
                          textAnchor={direction === 'input' ? 'end' : 'start'}
                        >
                          {pin}
                        </text>
                      </g>
                    )
                  }),
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </section>
  )
}
