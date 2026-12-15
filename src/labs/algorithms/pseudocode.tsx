export function Pseudocode({ lines, active }: { lines: readonly string[]; active: number }) {
  return (
    <section className="form-stack">
      <h2>Pseudocode</h2>
      <ol className="lab-code">
        {lines.map((line, i) => (
          <li key={i} aria-current={active === i ? 'step' : undefined}>
            <code>{line}</code>
          </li>
        ))}
      </ol>
    </section>
  )
}
