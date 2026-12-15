import type { ExperimentDefinition } from '../registry'
import { CONFIGURATION_VERSION, validateCircuit } from './model'

type Category =
  'Sandbox' | 'Basic logic' | 'Combinational circuits' | 'Expanded combinational logic'
type CircuitExperiment = ExperimentDefinition & { category: Category }

const sandboxExperiment: CircuitExperiment = {
  labId: 'digital-circuits',
  id: 'sandbox',
  title: 'Circuit sandbox',
  category: 'Sandbox',
  objectives: [],
  scored: false,
  configurationVersion: CONFIGURATION_VERSION,
  validateConfiguration: validateCircuit,
}
function lesson(id: string, title: string, category: Category): CircuitExperiment {
  return {
    labId: 'digital-circuits',
    id,
    title,
    category,
    objectives: [
      `Construct the ${title} circuit and verify its behavior for every input combination.`,
    ],
    configurationVersion: CONFIGURATION_VERSION,
    validateConfiguration: validateCircuit,
  }
}

export const circuitExperiments = [
  sandboxExperiment,
  lesson('and-gate', 'AND gate', 'Basic logic'),
  lesson('or-gate', 'OR gate', 'Basic logic'),
  lesson('not-gate', 'NOT gate', 'Basic logic'),
  lesson('nand-gate', 'NAND gate', 'Basic logic'),
  lesson('nor-gate', 'NOR gate', 'Basic logic'),
  lesson('xor-gate', 'XOR gate', 'Basic logic'),
  lesson('xnor-gate', 'XNOR gate', 'Basic logic'),
  lesson('universal-gates', 'Universal gates', 'Basic logic'),
  lesson('de-morgan', 'De Morgan’s laws', 'Basic logic'),
  lesson('half-adder', 'Half adder', 'Combinational circuits'),
  lesson('full-adder', 'Full adder', 'Combinational circuits'),
  lesson('half-subtractor', 'Half subtractor', 'Combinational circuits'),
  lesson('full-subtractor', 'Full subtractor', 'Combinational circuits'),
  lesson('multiplexer', '2-to-1 multiplexer', 'Combinational circuits'),
  lesson('demultiplexer', '1-to-2 demultiplexer', 'Combinational circuits'),
  lesson('decoder', '2-to-4 decoder', 'Combinational circuits'),
  lesson('encoder', '4-to-2 encoder', 'Combinational circuits'),
  lesson('comparator', 'One-bit magnitude comparator', 'Combinational circuits'),
  lesson('four-way-multiplexer', '4-to-1 multiplexer', 'Expanded combinational logic'),
  lesson('four-way-demultiplexer', '1-to-4 demultiplexer', 'Expanded combinational logic'),
  lesson('priority-encoder', '4-to-2 priority encoder', 'Expanded combinational logic'),
  lesson('two-bit-comparator', 'Two-bit magnitude comparator', 'Expanded combinational logic'),
  lesson('ripple-carry-adder', 'Four-bit ripple-carry adder', 'Expanded combinational logic'),
  lesson('boolean-expression', 'Build a Boolean expression', 'Expanded combinational logic'),
]
