import type { Gate } from './engine'
import type { Bit, Signal } from './model'
import { template } from './templates'
import type { Template } from './templates'

export type Practice = {
  question: string
  choices: readonly string[]
  answer: string
  explanation: string
}
export type Lesson = {
  design: Template
  buildGates: boolean
  expected: (inputs: readonly Bit[]) => Signal[]
  explanation: string
  expression: string
  application: string
  mistake: string
  task: string
  checkpoint: { row: Bit[]; output: number; reason: string }
  concept: Practice
  methods?: (Gate | null)[]
}
const binaryRows: Record<Exclude<Gate, 'not'>, readonly Bit[]> = {
  and: [0, 0, 0, 1],
  or: [0, 1, 1, 1],
  nand: [1, 1, 1, 0],
  nor: [1, 0, 0, 0],
  xor: [0, 1, 1, 0],
  xnor: [1, 0, 0, 1],
}

function gateLesson(
  gate: Gate,
  explanation: string,
  expression: string,
  application: string,
  mistake: string,
  concept: Practice,
): Lesson {
  const isNot = gate === 'not'
  const label = gate.toUpperCase()
  return {
    design: template(isNot ? ['A'] : ['A', 'B'], ({ inputs, add }) => [
      ['Y', add(gate, label, inputs[0]!, inputs[1])],
    ]),
    buildGates: true,
    expected: (bits) => [
      isNot ? (bits[0] === 0 ? 1 : 0) : binaryRows[gate][2 * bits[0]! + bits[1]!]!,
    ],
    explanation,
    expression,
    application,
    mistake,
    task: `Add a ${label} gate or construct its equivalent. Wire the named inputs and drive Y.`,
    checkpoint: { row: isNot ? [0] : [1, 1], output: 0, reason: explanation },
    concept,
  }
}

const bit = (value: boolean): Bit => (value ? 1 : 0)

export const gateLessons = {
  'and-gate': gateLesson(
    'and',
    'Y is 1 only when both A and B are 1.',
    'Y = A AND B',
    'Enable an operation only when two required conditions are true.',
    'One input at 1 cannot force the output high. A known 0 forces Y low even if the other signal is X.',
    {
      question: 'One input is 0 and the other is X. Why can AND still give a known result?',
      choices: [
        'Logic 0 forces the AND output low.',
        'X always means logic 1.',
        'One pin stores the previous output.',
      ],
      answer: 'Logic 0 forces the AND output low.',
      explanation: 'Even if X later resolves to either binary value, the known 0 keeps Y at 0.',
    },
  ),
  'or-gate': gateLesson(
    'or',
    'Y is 1 when either or both inputs are 1.',
    'Y = A OR B',
    'Turn on an indicator when either sensor reports an event.',
    'When both inputs are 1, OR still gives 1. XOR gives 0 for that row.',
    {
      question: 'Which gate keeps the output high when both event signals are high?',
      choices: ['XOR', 'OR', 'NOR'],
      answer: 'OR',
      explanation:
        'OR accepts one or more high inputs. XOR only accepts exactly one for a two-input gate.',
    },
  ),
  'not-gate': gateLesson(
    'not',
    'Y is the opposite of a known A. An X input stays X.',
    'Y = NOT A',
    'Convert an active-high control to its active-low complement.',
    'A spare output or missing wire cannot supply the input. The single input must be driven.',
    {
      question: 'What does NOT do to an undriven input in this simulator?',
      choices: ['Produce 0', 'Produce 1', 'Keep the result X'],
      answer: 'Keep the result X',
      explanation: 'Without a known input, the inverse could be either binary value.',
    },
  ),
  'nand-gate': gateLesson(
    'nand',
    'NAND inverts AND. Y is 0 only when A and B are both 1.',
    'Y = NOT(A AND B)',
    'Build other logic functions from one available gate type.',
    'The inversion bubble applies to the result of AND. It does not invert each input separately.',
    {
      question: 'How can one NAND gate invert A?',
      choices: [
        'Drive both inputs with A.',
        'Leave one input disconnected.',
        'Connect the output back to A.',
      ],
      answer: 'Drive both inputs with A.',
      explanation: 'A AND A equals A. Inverting it gives NOT A.',
    },
  ),
  'nor-gate': gateLesson(
    'nor',
    'NOR inverts OR. Y is 1 only when both inputs are 0.',
    'Y = NOT(A OR B)',
    'Detect when neither of two activity signals is asserted.',
    'A known 1 forces OR high and thus NOR low even if the other input is unknown.',
    {
      question: 'What does the small bubble at the NOR output mean?',
      choices: ['Store the output', 'Invert the OR result', 'Disconnect the output'],
      answer: 'Invert the OR result',
      explanation: 'The main gate computes OR. The output bubble changes 0 to 1 and 1 to 0.',
    },
  ),
  'xor-gate': gateLesson(
    'xor',
    'Y is 1 when the two known bits differ. Any unknown input makes Y unknown.',
    'Y = A XOR B',
    'Compute the sum bit of a half adder or detect two different bits.',
    'Unlike OR, XOR gives 0 when both inputs are 1.',
    {
      question: 'Why does XOR suit the sum output of a half adder?',
      choices: [
        'It detects a carry from two 1s.',
        'It produces 1 exactly when one input is 1.',
        'It preserves the first input.',
      ],
      answer: 'It produces 1 exactly when one input is 1.',
      explanation: 'Adding 1 and 1 gives binary 10, so the sum bit returns to 0 while carry is 1.',
    },
  ),
  'xnor-gate': gateLesson(
    'xnor',
    'XNOR inverts XOR. Y is 1 when the two known bits agree.',
    'Y = NOT(A XOR B)',
    'Compare two one-bit flags for equality.',
    'Two X inputs are not known equal bits. If either input is X, the output is X.',
    {
      question: 'Which useful condition does XNOR recognize on known inputs?',
      choices: ['Equality', 'At least one high input', 'One input higher than the other'],
      answer: 'Equality',
      explanation: 'XNOR is 1 for 00 and 11, the two rows where the bits agree.',
    },
  ),
  'universal-gates': {
    design: template(['A', 'B'], ({ inputs: [a, b], add }) => {
      const nandNotA = add('nand', 'NAND inverter A', a!, a!)
      const nandNotB = add('nand', 'NAND inverter B', b!, b!)
      const nandAB = add('nand', 'NAND of A and B', a!, b!)
      const nandAnd = add('nand', 'NAND-built AND', nandAB, nandAB)
      const nandOr = add('nand', 'NAND-built OR', nandNotA, nandNotB)
      const norNotA = add('nor', 'NOR inverter A', a!, a!)
      const norNotB = add('nor', 'NOR inverter B', b!, b!)
      const norAB = add('nor', 'NOR of A and B', a!, b!)
      const norAnd = add('nor', 'NOR-built AND', norNotA, norNotB)
      const norOr = add('nor', 'NOR-built OR', norAB, norAB)
      return [
        ['NAND NOT A', nandNotA],
        ['NAND AND', nandAnd],
        ['NAND OR', nandOr],
        ['NOR NOT A', norNotA],
        ['NOR AND', norAnd],
        ['NOR OR', norOr],
      ]
    }),
    expected: ([a, b]) => {
      const values = [bit(a === 0), bit(a === 1 && b === 1), bit(a === 1 || b === 1)]
      return [...values, ...values]
    },
    methods: ['nand', 'nand', 'nand', 'nor', 'nor', 'nor'],
    buildGates: false,
    explanation:
      'Either NAND alone or NOR alone can build NOT, AND and OR. Tie the two pins of one gate to the same source to make an inverter. Use inversion and De Morgan’s laws to create the other functions.',
    expression: 'NOT A = NAND(A, A) = NOR(A, A). AND = NOT NAND. OR = NOT NOR.',
    application: 'Design a circuit when you have only NAND chips or only NOR chips available.',
    mistake:
      'Logically equivalent output rows alone do not meet this exercise. Use only the named gate family in each output’s wiring.',
    task: 'Connect the six output pins to their correct NAND-only or NOR-only networks.',
    checkpoint: {
      row: [0, 1],
      output: 5,
      reason: 'The NOR-built OR keeps Y high because B is high.',
    },
    concept: {
      question: 'Why are NAND and NOR called universal gates?',
      choices: [
        'Either can build NOT, AND and OR.',
        'They eliminate the need for wires.',
        'They store one bit.',
      ],
      answer: 'Either can build NOT, AND and OR.',
      explanation: 'Combining NOT, AND and OR can express any Boolean function of binary inputs.',
    },
  },
  'de-morgan': {
    design: template(['A', 'B'], ({ inputs: [a, b], add }) => {
      const notA = add('not', 'NOT A', a!)
      const notB = add('not', 'NOT B', b!)
      return [
        ['NOT(A AND B)', add('nand', 'Invert AND', a!, b!)],
        ['NOT A OR NOT B', add('or', 'OR of inverses', notA, notB)],
        ['NOT(A OR B)', add('nor', 'Invert OR', a!, b!)],
        ['NOT A AND NOT B', add('and', 'AND of inverses', notA, notB)],
      ]
    }),
    expected: ([a, b]) => [
      bit(!(a === 1 && b === 1)),
      bit(a === 0 || b === 0),
      bit(!(a === 1 || b === 1)),
      bit(a === 0 && b === 0),
    ],
    buildGates: false,
    explanation:
      'Each law gives two ways to build the same binary behavior. Moving NOT inside parentheses flips AND to OR or OR to AND, and inverts both inputs.',
    expression: 'NOT(A AND B) = (NOT A) OR (NOT B). NOT(A OR B) = (NOT A) AND (NOT B).',
    application: 'Replace groups of gates when only a different gate type is available.',
    mistake:
      'Invert both inputs and exchange the operator. Inverting one input alone does not preserve the function.',
    task: 'Connect both implementations of each law to the matching named output pins.',
    checkpoint: { row: [0, 1], output: 3, reason: 'NOT A is 1 and NOT B is 0, so their AND is 0.' },
    concept: {
      question: 'What changes when you move NOT inside NOT(A AND B)?',
      choices: [
        'Only A is inverted.',
        'Both inputs are inverted and AND becomes OR.',
        'Both inputs are inverted and AND stays AND.',
      ],
      answer: 'Both inputs are inverted and AND becomes OR.',
      explanation: 'The result is true when at least one of the original inputs is false.',
    },
  },
} satisfies Record<string, Lesson>
