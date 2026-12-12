type TreeNode = { id: number; value: number; left: number | null; right: number | null }

export function TreeDiagram({
  nodes,
  root,
  active = [],
  label,
}: {
  nodes: readonly TreeNode[]
  root: number | null
  active?: readonly number[]
  label: string
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const positions = new Map<number, { x: number; y: number }>()
  let order = 0
  let maxDepth = 0
  function place(id: number | null, depth: number) {
    if (id === null) return
    const node = byId.get(id)
    if (!node) return
    place(node.left, depth + 1)
    positions.set(id, { x: 30 + order++ * 49, y: 27 + depth * 52 })
    maxDepth = Math.max(maxDepth, depth)
    place(node.right, depth + 1)
  }
  place(root, 0)

  return (
    <section className="form-stack">
      <h3>{label}</h3>
      {root === null ? (
        <p>Tree is empty.</p>
      ) : (
        <>
          <div className="lab-diagram" tabIndex={0} role="region" aria-label={`${label} diagram`}>
            <svg
              aria-hidden="true"
              width={Math.max(100, 66 + (order - 1) * 49)}
              height={maxDepth * 52 + 58}
            >
              {nodes.flatMap((node) => {
                const from = positions.get(node.id)
                return [node.left, node.right].map((child) => {
                  const to = child === null ? undefined : positions.get(child)
                  return from && to ? (
                    <line
                      key={`${node.id}-${child}`}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      className="lab-edge"
                    />
                  ) : null
                })
              })}
              {nodes.map((node) => {
                const pos = positions.get(node.id)
                return pos ? (
                  <g key={node.id} className="lab-node" data-active={active.includes(node.id)}>
                    <circle cx={pos.x} cy={pos.y} r={19} />
                    <text x={pos.x} y={pos.y} textAnchor="middle" dominantBaseline="central">
                      {node.value}
                    </text>
                  </g>
                ) : null
              })}
            </svg>
          </div>
          <details>
            <summary>Tree relationships</summary>
            <ul className="list-disc pl-5">
              {nodes.map((node) => (
                <li key={node.id}>
                  Node {node.id}, value {node.value}
                  {node.id === root ? ', root' : ''}. Left {node.left ?? 'none'}, right{' '}
                  {node.right ?? 'none'}.
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  )
}
