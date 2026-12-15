import type { Lesson } from './lessons'
import type { Bit } from './model'
import { template } from './templates'
import type { Build } from './templates'

const bit = (condition: boolean): Bit => (condition ? 1 : 0)
const sum = (bits: readonly Bit[]) => bits.reduce<number>((total, input) => total + input, 0)
const addition = (bits: readonly Bit[]) => {
  const total = sum(bits)
  return [bit(total % 2 === 1), bit(total >= 2)]
}
const subtraction = ([a, b, borrow]: readonly Bit[]) => {
  const total = a! - b! - (borrow ?? 0)
  return [bit(total % 2 !== 0), bit(total < 0)]
}

export function fullAdder(
  add: Build['add'],
  a: string,
  b: string,
  carry: string,
  suffix = '',
): [string, string] {
  const partial = add('xor', 'Partial sum' + suffix, a, b)
  const both = add('and', 'Both data bits high' + suffix, a, b)
  const incoming = add('and', 'Carry input term' + suffix, partial, carry)
  return [
    add('xor', 'Sum bit' + suffix, partial, carry),
    add('or', 'Carry out' + suffix, both, incoming),
  ]
}

export function selector(
  add: Build['add'],
  zero: string,
  one: string,
  select: string,
  suffix = '',
) {
  const inverse = add('not', 'Invert select' + suffix, select)
  const zeroPath = add('and', 'Data 0 path' + suffix, zero, inverse)
  const onePath = add('and', 'Data 1 path' + suffix, one, select)
  return add('or', 'Combine paths' + suffix, zeroPath, onePath)
}

export function decode(add: Build['add'], high: string, low: string) {
  const notHigh = add('not', 'Invert high bit', high)
  const notLow = add('not', 'Invert low bit', low)
  return [
    add('and', 'Address 00', notHigh, notLow),
    add('and', 'Address 01', notHigh, low),
    add('and', 'Address 10', high, notLow),
    add('and', 'Address 11', high, low),
  ]
}

export const combinationalLessons = {
  'half-adder': {
    design: template(['A', 'B'], ({ inputs: [a, b], add }) => [
      ['Sum', add('xor', 'Sum gate', a!, b!)],
      ['Carry', add('and', 'Carry gate', a!, b!)],
    ]),
    expected: addition,
    buildGates: true,
    explanation:
      'A half adder adds two bits. XOR gives the low bit called Sum. AND gives the high bit called Carry. Together they form the binary result.',
    expression: 'Sum = A XOR B. Carry = A AND B. Total = 2 × Carry + Sum.',
    application: 'Add two bits at the least significant position when there is no carry input.',
    mistake: 'For 1 + 1 the binary result is 10. Sum is 0 and Carry is 1.',
    task: 'Build both outputs from switches A and B. Use one XOR for Sum and one AND for Carry, or an equivalent construction.',
    checkpoint: {
      row: [1, 1],
      output: 1,
      reason: 'Adding two 1s gives binary 10, so Carry is high.',
    },
    concept: {
      question: 'Which output records the two’s place of the result?',
      choices: ['Sum', 'Carry', 'Either output'],
      answer: 'Carry',
      explanation: 'Sum is the ones place. Carry contributes a value of 2.',
    },
  },
  'full-adder': {
    design: template(['A', 'B', 'Carry In'], ({ inputs: [a, b, carry], add }) => {
      const [result, next] = fullAdder(add, a!, b!, carry!)
      return [
        ['Sum', result],
        ['Carry Out', next],
      ]
    }),
    expected: addition,
    buildGates: false,
    explanation:
      'A full adder adds A, B and the carry from a lower bit. Two XOR gates form the sum. Two AND paths feed an OR for the carry.',
    expression: 'Sum = (A XOR B) XOR Carry In. Carry Out = (A AND B) OR (Carry In AND (A XOR B)).',
    application: 'Connect full adders to add several binary positions.',
    mistake: 'Carry In belongs to this stage. Carry Out goes to the next more significant stage.',
    task: 'Connect the finished sum and carry networks to the correct named outputs.',
    checkpoint: {
      row: [1, 1, 1],
      output: 1,
      reason: 'The total is 3, or binary 11. Carry Out is high.',
    },
    concept: {
      question: 'When does Carry Out become 1?',
      choices: ['Exactly one input is 1', 'At least two inputs are 1', 'All inputs are 0'],
      answer: 'At least two inputs are 1',
      explanation: 'A total of two or three needs the two’s place in the binary result.',
    },
  },
  'half-subtractor': {
    design: template(['A', 'B'], ({ inputs: [a, b], add }) => [
      ['Difference', add('xor', 'Difference gate', a!, b!)],
      ['Borrow', add('and', 'Borrow gate', add('not', 'Invert A', a!), b!)],
    ]),
    expected: subtraction,
    buildGates: false,
    explanation:
      'A is the bit you subtract from. B is the bit you subtract. XOR gives the difference bit. Borrow goes high when A is 0 and B is 1.',
    expression: 'Difference = A XOR B. Borrow = (NOT A) AND B.',
    application: 'Subtract two one-bit values without a borrow input.',
    mistake: 'Borrow depends on which bit is A. Swapping A and B can change Borrow.',
    task: 'Connect the XOR result and the borrow condition to their named outputs.',
    checkpoint: {
      row: [0, 1],
      output: 1,
      reason: 'Subtracting 1 from 0 needs a borrow from the next place.',
    },
    concept: {
      question: 'Which input combination requires a borrow?',
      choices: ['A = 0, B = 1', 'A = 1, B = 0', 'A = 1, B = 1'],
      answer: 'A = 0, B = 1',
      explanation: 'A borrow is required exactly when B is larger than A.',
    },
  },
  'full-subtractor': {
    design: template(['A', 'B', 'Borrow In'], ({ inputs: [a, b, borrow], add }) => {
      const partial = add('xor', 'Partial difference', a!, b!)
      const first = add('and', 'A smaller than B', add('not', 'Invert A', a!), b!)
      const second = add(
        'and',
        'Incoming borrow term',
        borrow!,
        add('not', 'Invert partial bit', partial),
      )
      return [
        ['Difference', add('xor', 'Difference bit', partial, borrow!)],
        ['Borrow Out', add('or', 'Borrow out', first, second)],
      ]
    }),
    expected: subtraction,
    buildGates: false,
    explanation:
      'Subtract B and Borrow In from A. If the result is negative, borrow from the next place and keep the one-bit difference.',
    expression:
      'Difference = (A XOR B) XOR Borrow In. Borrow Out = ((NOT A) AND B) OR (Borrow In AND NOT(A XOR B)).',
    application: 'Chain subtractors by passing Borrow Out from a lower position to the higher one.',
    mistake: 'Borrow In is an extra subtraction. A + Borrow In computes a different value.',
    task: 'Wire Difference and Borrow Out and check all eight combinations.',
    checkpoint: {
      row: [0, 1, 1],
      output: 1,
      reason: 'The total is −2. Difference is 0 and Borrow Out is 1, so 0 − 2 gives −2.',
    },
    concept: {
      question:
        'How do Difference and Borrow Out represent the signed arithmetic result for one stage?',
      choices: [
        'Difference + 2 × Borrow Out',
        'Difference − 2 × Borrow Out',
        'Borrow Out − Difference',
      ],
      answer: 'Difference − 2 × Borrow Out',
      explanation:
        'A borrow represents subtracting a value of two from the retained difference bit.',
    },
  },
  multiplexer: {
    design: template(['Data 0', 'Data 1', 'Select'], ({ inputs: [zero, one, select], add }) => [
      ['Y', selector(add, zero!, one!, select!)],
    ]),
    expected: ([zero, one, select]) => [select === 0 ? zero! : one!],
    buildGates: true,
    explanation:
      'A multiplexer chooses one data input. Select 0 enables the Data 0 path and Select 1 enables the Data 1 path. The OR gate combines the paths.',
    expression: 'Y = ((NOT Select) AND Data 0) OR (Select AND Data 1).',
    application: 'Choose which of two registers sends data to a shared output.',
    mistake: 'The switch labeled Select chooses the route. It is not itself the forwarded data.',
    task: 'Build the two conditional data paths, then combine them at Y.',
    checkpoint: { row: [0, 1, 1], output: 0, reason: 'Select is 1, so Data 1 reaches Y.' },
    concept: {
      question: 'When Data 0 is 1 and Select is 1, what determines Y?',
      choices: ['Data 0', 'Data 1', 'Both inputs are always ORed'],
      answer: 'Data 1',
      explanation: 'Select 1 disables the first path and enables the Data 1 path.',
    },
  },
  demultiplexer: {
    design: template(['Data', 'Select'], ({ inputs: [data, select], add }) => [
      ['Y0', add('and', 'Route to Y0', data!, add('not', 'Invert Select', select!))],
      ['Y1', add('and', 'Route to Y1', data!, select!)],
    ]),
    expected: ([data, select]) => (select === 0 ? [data!, 0] : [0, data!]),
    buildGates: false,
    explanation:
      'One data input is routed to one of two outputs. The unselected output is 0 for a known Select.',
    expression: 'Y0 = Data AND NOT Select. Y1 = Data AND Select.',
    application: 'Send a single control signal to one of two destinations.',
    mistake: 'If Data is 0, both outputs read 0 even though one path is selected.',
    task: 'Wire both routed signals to Y0 and Y1.',
    checkpoint: { row: [1, 1], output: 1, reason: 'Select 1 routes Data to Y1.' },
    concept: {
      question: 'What are Y0 and Y1 when Data is 0 regardless of Select?',
      choices: ['0, 0', '0, 1', '1, 1'],
      answer: '0, 0',
      explanation: 'Data gates both paths. A zero data value cannot drive a selected output high.',
    },
  },
  decoder: {
    design: template(['A1', 'A0'], ({ inputs: [high, low], add }) =>
      decode(add, high!, low!).map((source, index) => ['Y' + index, source]),
    ),
    expected: ([high, low]) => [0, 1, 2, 3].map((index) => bit(index === 2 * high! + low!)),
    buildGates: false,
    explanation:
      'The two input bits select one active-high output. A1 is the most significant bit. Each output ANDs the input or its inverse for one address.',
    expression: 'Output number = 2 × A1 + A0. That output is high and the others are low.',
    application: 'Select one of four memory or device addresses.',
    mistake: 'Reading A0 as the most significant bit swaps the 01 and 10 output rows.',
    task: 'Connect all four address paths to the correct output numbers.',
    checkpoint: { row: [1, 0], output: 2, reason: 'Binary 10 is decimal 2, which selects Y2.' },
    concept: {
      question: 'For A1 = 0 and A0 = 1, which output is high?',
      choices: ['Y1', 'Y2', 'Y3'],
      answer: 'Y1',
      explanation: 'The high bit contributes zero and the low bit contributes one.',
    },
  },
  encoder: {
    design: template(['D0', 'D1', 'D2', 'D3'], ({ inputs, add }) => {
      const single = inputs.map((source, index) => {
        const others = inputs.filter((_, position) => index !== position)
        const pair = add('or', 'Other pair ' + index, others[0]!, others[1]!)
        const anyOther = add('or', 'Any other input ' + index, pair, others[2]!)
        return add(
          'and',
          'Only D' + index,
          source,
          add('not', 'None of the others ' + index, anyOther),
        )
      })
      const high = add('or', 'High code bit', single[2]!, single[3]!)
      const low = add('or', 'Low code bit', single[1]!, single[3]!)
      const valid = add(
        'or',
        'Valid one-hot input',
        add('or', 'Selected D0 or D1', single[0]!, single[1]!),
        add('or', 'Selected D2 or D3', single[2]!, single[3]!),
      )
      return [
        ['Code 1', high],
        ['Code 0', low],
        ['Valid', valid],
      ]
    }),
    expected: (bits) => {
      const position = bits.indexOf(1)
      return sum(bits) === 1 ? [bit(position >= 2), bit(position % 2 === 1), 1] : [0, 0, 0]
    },
    buildGates: false,
    explanation:
      'A basic encoder converts exactly one asserted input to a binary code. This circuit reports Valid = 0 and masks the code to 00 when no input or several inputs are high.',
    expression: 'One-hot input Dn with Valid = 1 maps to binary n in Code 1 and Code 0.',
    application: 'Convert a one-of-four control signal to a two-bit selector.',
    mistake:
      'Code 00 only identifies D0 when Valid is high. A priority encoder handles several asserted inputs by choosing one.',
    task: 'Connect the high code bit, low code bit, and validity output to their corresponding signals.',
    checkpoint: {
      row: [0, 1, 1, 0],
      output: 2,
      reason: 'Two inputs are asserted, so the one-hot validity output is low.',
    },
    concept: {
      question: 'How can you tell a real D0 code from an invalid 00 code?',
      choices: ['Read Valid.', 'Read Code 0 only.', 'Count the output pins.'],
      answer: 'Read Valid.',
      explanation:
        'The code uses 00 for D0 and also masks invalid cases to 00. Valid distinguishes them.',
    },
  },
  comparator: {
    design: template(['A', 'B'], ({ inputs: [a, b], add }) => [
      ['Greater', add('and', 'A greater than B', a!, add('not', 'Invert B', b!))],
      ['Equal', add('xnor', 'Equal bits', a!, b!)],
      ['Less', add('and', 'A less than B', add('not', 'Invert A', a!), b!)],
    ]),
    expected: ([a, b]) => [bit(a! > b!), bit(a === b), bit(a! < b!)],
    buildGates: false,
    explanation:
      'A one-bit comparator reports exactly one of Greater, Equal and Less for known inputs. XNOR detects equality.',
    expression: 'Greater = A AND NOT B. Equal = A XNOR B. Less = NOT A AND B.',
    application: 'Compare two flags or build a comparison across several bit positions.',
    mistake:
      'Greater and Less refer to A relative to B. Swapping the inputs swaps those two outputs.',
    task: 'Connect each comparison result to the corresponding output pin.',
    checkpoint: { row: [1, 0], output: 0, reason: 'A is 1 and B is 0, so Greater is high.' },
    concept: {
      question: 'Which signal is high when A and B are both 0?',
      choices: ['Greater', 'Equal', 'Less'],
      answer: 'Equal',
      explanation: 'The two known bits are equal even when both are low.',
    },
  },
} satisfies Record<string, Lesson>
