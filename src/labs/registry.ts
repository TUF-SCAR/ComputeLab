import { Binary, Braces, CircuitBoard, Database } from 'lucide-react'
import { algorithmExperiments } from './algorithms/catalog'
import { sqlExperiments } from './databases/catalog'
import { circuitExperiments } from './circuits/catalog'

export const laboratories = [
  {
    id: 'algorithms',
    name: 'Algorithms and Data Structures',
    icon: Binary,
    color: 'blue',
    description: 'Explore how algorithms transform data and how data structures organize it.',
    focus:
      'Step through changes in data, inspect intermediate states, and compare how different approaches behave.',
  },
  {
    id: 'programming',
    name: 'Programming',
    icon: Braces,
    color: 'violet',
    description: 'Follow program execution and see how variables and control flow change.',
    focus: 'Inspect the current line, values in scope, and the sequence of program operations.',
  },
  {
    id: 'databases',
    name: 'Databases',
    icon: Database,
    color: 'green',
    description: 'Practice SQL and see how queries transform tables and results.',
    focus: 'Explore relationships between tables and see what changes when you modify a query.',
  },
  {
    id: 'digital-circuits',
    name: 'Digital Circuits',
    icon: CircuitBoard,
    color: 'amber',
    description: 'Build digital circuits and inspect how signals move through logic gates.',
    focus: 'Connect components, change inputs, and observe how outputs respond.',
  },
] as const

export type LabId = (typeof laboratories)[number]['id']

export interface ExperimentDefinition {
  labId: LabId
  id: string
  title: string
  objectives: readonly string[]
  scored?: boolean
  configurationVersion: number
  validateConfiguration: (value: unknown) => boolean
}

export const experiments: readonly ExperimentDefinition[] = [
  ...algorithmExperiments,
  ...sqlExperiments,
  ...circuitExperiments,
]
export function findExperiment(labId: LabId, experimentId: string) {
  return experiments.find((entry) => entry.labId === labId && entry.id === experimentId)
}
