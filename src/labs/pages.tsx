import { FlaskConical, Hammer } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Action, Empty, PageHeading, Tabs } from '../shared/ui'
import { ExperimentWorkspace } from '../simulation/workspace'
import { laboratories } from './registry'
import { LabCards } from './cards'
import { algorithmExperiments } from './algorithms/catalog'
import { sqlExperiments } from './databases/catalog'
import { circuitExperiments } from './circuits/catalog'

export function Laboratories() {
  return (
    <>
      <PageHeading title="Laboratories">Explore the four subject areas in ComputeLab.</PageHeading>
      <LabCards />
    </>
  )
}

export function Laboratory() {
  const { labId } = useParams()
  const lab = laboratories.find((entry) => entry.id === labId)
  if (!lab) return <NotFound />
  return (
    <>
      <Link className="back-link" to="/laboratories">
        ← All laboratories
      </Link>
      <PageHeading title={lab.name}>{lab.description}</PageHeading>
      {lab.id === 'algorithms' ? (
        <AlgorithmCatalogue />
      ) : lab.id === 'databases' ? (
        <section className="card form-stack">
          <h2>SQLite experiments</h2>
          <p>Run SQL locally on a fictional college database.</p>
          <ul className="list-rows">
            {sqlExperiments.map((experiment) => (
              <li key={experiment.id}>
                <Link to={`/laboratories/databases/${experiment.id}`}>{experiment.title}</Link>
                <p>{experiment.objectives[0]}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : lab.id === 'digital-circuits' ? (
        <CircuitCatalogue />
      ) : (
        <ExperimentWorkspace
          stage={
            <>
              <Hammer aria-hidden="true" size={22} />
              <Empty title="This laboratory is in development">
                Experiments will appear here when they are ready for students.
              </Empty>
            </>
          }
          instructions={
            <Tabs
              label="Laboratory information"
              tabs={[
                { id: 'overview', label: 'Overview', content: <p>{lab.focus}</p> },
                {
                  id: 'experiments',
                  label: 'Experiments',
                  content: <p>No experiments are available yet.</p>,
                },
              ]}
            />
          }
        />
      )}
    </>
  )
}

function CircuitCatalogue() {
  const categories = [...new Set(circuitExperiments.map((entry) => entry.category))]
  return (
    <div className="form-stack">
      {categories.map((category) => (
        <section key={category} className="card form-stack">
          <h2>{category}</h2>
          <ul className="list-rows">
            {circuitExperiments
              .filter((entry) => entry.category === category)
              .map((experiment) => (
                <li key={experiment.id}>
                  <Link to={`/laboratories/digital-circuits/${experiment.id}`}>
                    {experiment.title}
                  </Link>
                  <p>
                    {experiment.objectives[0] ??
                      'Start with an empty board and build your own circuit.'}
                  </p>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function AlgorithmCatalogue() {
  const categories = [...new Set(algorithmExperiments.map((entry) => entry.category))]
  return (
    <div className="form-stack">
      {categories.map((category) => (
        <section key={category} className="card form-stack">
          <h2>{category}</h2>
          <ul className="list-rows">
            {algorithmExperiments
              .filter((entry) => entry.category === category)
              .map((entry) => (
                <li key={entry.id}>
                  <Link to={`/laboratories/algorithms/${entry.id}`}>{entry.title}</Link>
                  <p>{entry.objectives[0]}</p>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function About() {
  return (
    <>
      <PageHeading title="About ComputeLab">
        An interactive virtual laboratory for computer engineering students.
      </PageHeading>
      <section className="card prose-stack">
        <h2>Diploma major project</h2>
        <p>
          ComputeLab is a fifth-semester Diploma in Computer Engineering project. Its goal is to
          help students connect theory to practice through interactive experiments.
        </p>
        <h2>Project team</h2>
        <ul className="list-disc pl-5">
          <li>K. Rakendu Vadan</li>
          <li>P. Bahumick Gnana Charan</li>
          <li>P. Teja Rao</li>
          <li>V. Mohith</li>
        </ul>
      </section>
    </>
  )
}

export function NotFound() {
  return (
    <>
      <FlaskConical aria-hidden="true" />
      <PageHeading title="Page not found">Check the address or return to the overview.</PageHeading>
      <Action to="/">Return home</Action>
    </>
  )
}
