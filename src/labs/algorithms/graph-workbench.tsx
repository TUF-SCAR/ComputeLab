import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ExperimentWorkspace } from '../../simulation/workspace'
import { Playback, usePlayback } from '../../simulation/playback'
import { Button, Field, Notice } from '../../shared/ui'
import type { Json } from '../../supabase/types'
import type { ExperimentDefinition } from '../registry'
import { Checkpoint, SaveConfiguration } from '../../learning/experiment-tools'
import { Pseudocode } from './pseudocode'
import { graphExamples, MAX_EDGES, MAX_VERTICES, parseGraph, validGraph } from './graph-input'
import type { GraphId, GraphInput } from './graph-input'
import { runGraph } from './graph-engine'
import type { GraphRun } from './graph-engine'
import { GraphDiagram } from './graph-view'
import { useExperimentLearning } from '../../learning/use-learning'
import type { Learning } from '../../learning/use-learning'

const graphEducation = {
  'breadth-first-search': {
    detail:
      'Visit a start vertex, then reach neighbors level by level with a FIFO queue. BFS can compute shortest paths by hop count on unweighted graphs. This lesson reports the visit order and discovery parent. Edge weights are ignored.',
    complexity:
      'Core traversal Θ(V + E) time and Θ(V) auxiliary storage with adjacency lists. Preparing ordered neighbors and saving frames are additional work.',
    code: [
      'Read the graph',
      'Discover the start and enqueue it',
      'Dequeue and visit the front vertex',
      'Inspect its neighbors in lexical order',
      'Enqueue each neighbor when first discovered',
      'Return traversal from the start component',
    ],
    prompt: 'Which vertex is third in the visit order?',
  },
  'depth-first-search': {
    detail:
      'Follow one neighbor as far as possible before returning. Each stack frame remembers the next neighbor to try. A discovered vertex is never pushed again, even when there is a cycle. DFS is useful for exploring branching paths. Edge weights are ignored.',
    complexity:
      'Core traversal Θ(V + E) time and Θ(V) auxiliary space in the worst case. Ordered adjacency preparation and saved frames add work.',
    code: [
      'Read the graph',
      'Discover the start and push its frame',
      'Inspect the next lexically ordered neighbor',
      'Visit an undiscovered neighbor and push its frame',
      'Pop when all neighbors have been inspected',
      'Return traversal from the start component',
    ],
    prompt: 'Which vertex is third in the visit order?',
  },
  'dijkstra-shortest-path': {
    detail:
      'Find a least-cost route when every edge cost is nonnegative. Finalize the reachable vertex with smallest tentative distance. For each outgoing edge, improve its neighbor only when the new route is strictly shorter. Equal distances finalize by lexical label. A path follows predecessors backward from the destination.',
    complexity:
      'Core linear-scan selection takes O(V² + E) time with Θ(V) extra algorithm state aside from the graph. Sorting neighbors, copying the frontier for display and retaining trace snapshots cost additional time and space.',
    code: [
      'Read a nonnegative weighted graph',
      'Set start distance to zero',
      'Finalize the smallest tentative distance',
      'Inspect edges and compute a candidate cost',
      'If strictly shorter, set the distance and predecessor',
      'Reconstruct the destination path if reachable',
    ],
    prompt: 'What is the shortest weighted distance from A to D?',
  },
} satisfies Record<GraphId, { detail: string; complexity: string; code: string[]; prompt: string }>

type Execution = { graph: GraphInput; run: GraphRun; challenge: boolean; sequence: number }

function formValues(graph: GraphInput) {
  return {
    vertices: graph.vertices.join(', '),
    edges: graph.edges.map((edge) => `${edge.from} ${edge.to} ${edge.weight}`).join('\n'),
    start: graph.start,
    destination: graph.destination,
    directed: graph.directed,
  }
}

export function GraphWorkbench({
  id,
  experiment,
  restored,
  store,
}: {
  id: GraphId
  experiment: ExperimentDefinition
  restored: Json | undefined
  store: (configuration: Json) => void
}) {
  const weighted = id === 'dijkstra-shortest-path'
  const sample = graphExamples[weighted ? 2 : 0]!.input
  const initial = validGraph(restored) ? restored : sample
  const [input, setInput] = useState(() => formValues(initial))
  const [error, setError] = useState('')
  const [execution, setExecution] = useState<Execution | null>(() =>
    validGraph(restored)
      ? { graph: restored, run: runGraph(id, restored), challenge: false, sequence: 0 }
      : null,
  )
  const next = useRef(0)
  const learning = useExperimentLearning(id)
  const objective = experiment.objectives[0] ?? ''
  const lesson = graphEducation[id]

  function run(graph: GraphInput, challenge = false) {
    const trace = runGraph(id, graph)
    setExecution({ graph, run: trace, challenge, sequence: ++next.current })
    store(graph)
    learning.interact()
  }
  function update(field: Partial<typeof input>) {
    setInput((old) => ({ ...old, ...field }))
    setError('')
    setExecution(null)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      run(parseGraph({ ...input, destination: weighted ? input.destination : input.start }))
    } catch (failure) {
      setExecution(null)
      setError(failure instanceof Error ? failure.message : 'Could not generate the graph trace.')
    }
  }
  function loadChallenge() {
    setInput(formValues(sample))
    setError('')
    run(sample, true)
  }

  return (
    <div className="form-stack">
      <section className="card form-stack">
        <h2>Graph input</h2>
        <form className="form-stack" onSubmit={submit}>
          <Field
            label="Vertices (comma-separated)"
            value={input.vertices}
            maxLength={220}
            onChange={(event) => update({ vertices: event.target.value })}
          />
          <label className="field">
            Edges
            <textarea
              rows={6}
              maxLength={2048}
              value={input.edges}
              onChange={(event) => update({ edges: event.target.value })}
            />
          </label>
          <p>
            Enter up to {MAX_VERTICES} vertices and {MAX_EDGES} edges. Use one edge per line, such
            as A B 3. Weight is optional and defaults to 1. Weights must be whole numbers from 0 to
            999. Leave edges blank for an edgeless graph.
          </p>
          <label className="lab-checkbox">
            <input
              type="checkbox"
              checked={input.directed}
              onChange={(event) => update({ directed: event.target.checked })}
            />
            Directed edges
          </label>
          <div className="lab-actions">
            <Field
              label="Start vertex"
              value={input.start}
              maxLength={8}
              onChange={(event) => update({ start: event.target.value })}
            />
            {weighted && (
              <Field
                label="Destination vertex"
                value={input.destination}
                maxLength={8}
                required
                onChange={(event) => update({ destination: event.target.value })}
              />
            )}
          </div>
          <div className="lab-actions">
            <label className="field">
              Graph preset
              <select
                defaultValue=""
                onChange={(event) => {
                  const preset = graphExamples[Number(event.target.value)]
                  if (event.target.value && preset) update(formValues(preset.input))
                }}
              >
                <option value="">Choose a graph</option>
                {graphExamples.map((example, index) => (
                  <option key={example.name} value={index}>
                    {example.name}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">Generate trace</Button>
          </div>
        </form>
        {error && <Notice error>{error}</Notice>}
        <SaveConfiguration experiment={experiment} configuration={execution?.graph ?? null} />
      </section>
      {execution ? (
        <GraphPlayback
          key={execution.sequence}
          id={id}
          execution={execution}
          objective={objective}
          loadChallenge={loadChallenge}
          learning={learning}
        />
      ) : (
        <ExperimentWorkspace
          stage={
            <div className="form-stack">
              <h2>Graph visualization</h2>
              <p>Generate a trace or load the guided challenge to begin.</p>
              <Checkpoint
                objective={objective}
                prompt={lesson.prompt}
                expected={null}
                onLoad={loadChallenge}
                learning={learning}
              />
            </div>
          }
          instructions={<GraphInstructions id={id} active={-1} />}
        />
      )}
    </div>
  )
}

function GraphPlayback({
  id,
  execution,
  objective,
  loadChallenge,
  learning,
}: {
  id: GraphId
  execution: Execution
  objective: string
  loadChallenge: () => void
  learning: Learning
}) {
  const { graph, run } = execution
  const controls = usePlayback(run.steps.length - 1)
  const [layout, setLayout] = useState<'circle' | 'grid'>('circle')
  const frame = run.steps[controls.step]!
  const { state } = frame
  const weighted = id === 'dijkstra-shortest-path'
  const final = controls.step === controls.stepCount
  const answer = weighted ? run.cost : run.order[2]
  const expected = execution.challenge && final && answer != null ? String(answer) : null
  const frontier =
    id === 'depth-first-search'
      ? 'Stack (top last)'
      : weighted
        ? 'Tentative vertices'
        : 'Queue (front first)'

  return (
    <ExperimentWorkspace
      stage={
        <div className="form-stack">
          <h2>Graph visualization</h2>
          <p aria-live={controls.playing ? 'off' : 'polite'}>{frame.explanation}</p>
          <Button
            className="secondary"
            onClick={() => setLayout(layout === 'circle' ? 'grid' : 'circle')}
          >
            Use {layout === 'circle' ? 'grid' : 'circle'} layout
          </Button>
          <GraphDiagram input={graph} state={state} layout={layout} weighted={weighted} />
          <p>
            Current vertex {state.current ?? 'none'}. {frontier}{' '}
            {state.frontier.join(', ') || '(empty)'}.
          </p>
          <p>
            {weighted ? 'Finalization' : 'Visit'} order {state.order.join(' → ') || '(empty)'}.
          </p>
          <details>
            <summary>Edges</summary>
            {graph.edges.length > 0 ? (
              <ul className="list-disc pl-5">
                {graph.edges.map((edge) => (
                  <li key={`${edge.from}:${edge.to}`}>
                    {edge.from} {graph.directed ? '→' : '↔'} {edge.to}
                    {weighted && ` (weight ${edge.weight})`}
                  </li>
                ))}
              </ul>
            ) : (
              <p>This graph has no edges.</p>
            )}
          </details>
          <div className="lab-diagram">
            <table className="lab-state-table">
              <caption>{weighted ? 'Tentative and finalized distances' : 'Vertex state'}</caption>
              <thead>
                <tr>
                  <th scope="col">Vertex</th>
                  <th scope="col">State</th>
                  {weighted && <th scope="col">Distance</th>}
                  <th scope="col">Predecessor</th>
                </tr>
              </thead>
              <tbody>
                {graph.vertices
                  .slice()
                  .sort()
                  .map((vertex) => (
                    <tr key={vertex}>
                      <th scope="row">{vertex}</th>
                      <td>
                        {state.finalized.includes(vertex)
                          ? weighted
                            ? 'Finalized'
                            : 'Processed'
                          : state.discovered.includes(vertex)
                            ? weighted
                              ? 'Tentative'
                              : 'Discovered'
                            : weighted && final
                              ? 'Unreachable'
                              : 'Unvisited'}
                      </td>
                      {weighted && <td>{state.distances[vertex] ?? '∞'}</td>}
                      <td>{state.previous[vertex] ?? '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {final && (
            <p>
              <strong>Result</strong> {run.message}
            </p>
          )}
        </div>
      }
      controls={<Playback controls={controls} onInteraction={learning.interact} />}
      instructions={<GraphInstructions id={id} active={frame.line} />}
      inspector={
        <Checkpoint
          objective={objective}
          prompt={graphEducation[id].prompt}
          expected={expected}
          onLoad={loadChallenge}
          learning={learning}
        />
      }
    />
  )
}

function GraphInstructions({ id, active }: { id: GraphId; active: number }) {
  const lesson = graphEducation[id]
  return (
    <div className="form-stack">
      <h2>How it works</h2>
      <p>{lesson.detail}</p>
      <p>{lesson.complexity}</p>
      <p>
        Vertex labels are case-sensitive and neighbors are inspected in lexical order. Choosing
        circle or grid changes only the drawing.
      </p>
      <Pseudocode lines={lesson.code} active={active} />
    </div>
  )
}
