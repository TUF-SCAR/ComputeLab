import { decode, fullAdder, selector } from './combinational'
import type { Lesson } from './lessons'
import type { Bit } from './model'
import { template } from './templates'

const bit = (condition: boolean): Bit => (condition ? 1 : 0)
const unsigned = (bits: readonly Bit[]) => bits.reduce<number>((value, next) => value * 2 + next, 0)
const written = (value: number, width: number) =>
  Array.from({ length: width }, (_, index) => bit((value & (1 << (width - index - 1))) !== 0))

export const expandedLessons = {
  'four-way-multiplexer': {
    design: template(
      ['Data 0', 'Data 1', 'Data 2', 'Data 3', 'Select 1', 'Select 0'],
      ({ inputs: [d0, d1, d2, d3, high, low], add }) => {
        const first = selector(add, d0!, d1!, low!, ' for pair 01')
        const second = selector(add, d2!, d3!, low!, ' for pair 23')
        return [['Y', selector(add, first, second, high!, ' for final pair')]]
      },
    ),
    expected: (bits) => [bits[unsigned(bits.slice(4))]!],
    buildGates: false,
    explanation:
      'Select 0 chooses one value within each pair. Select 1 chooses the first or second pair. Three 2-to-1 selectors implement the complete 4-to-1 circuit.',
    expression: 'Selected data number = 2 × Select 1 + Select 0.',
    application: 'Choose one of four data sources for a shared line.',
    mistake: 'Select 1 is the more significant bit. The address 10 chooses Data 2.',
    task: 'Connect the selected signal from the last selector to Y. Verify all 64 input combinations.',
    checkpoint: {
      row: [0, 1, 0, 1, 1, 0],
      output: 0,
      reason: 'Select 10 chooses Data 2, which is 0.',
    },
    concept: {
      question: 'Which select bit chooses between the pair 0–1 and the pair 2–3?',
      choices: ['Select 0', 'Select 1', 'Data 3'],
      answer: 'Select 1',
      explanation:
        'The high select bit chooses the pair, and the low select bit chooses within it.',
    },
  },
  'four-way-demultiplexer': {
    design: template(['Data', 'Select 1', 'Select 0'], ({ inputs: [data, high, low], add }) =>
      decode(add, high!, low!).map((address, index) => [
        'Y' + index,
        add('and', 'Route to Y' + index, data!, address),
      ]),
    ),
    expected: ([data, high, low]) =>
      [0, 1, 2, 3].map((index) => bit(data === 1 && index === 2 * high! + low!)),
    buildGates: false,
    explanation:
      'A two-bit decoder enables one of four AND paths. The enabled path forwards Data. When Data is 0, all four outputs are 0.',
    expression: 'Y at the selected address equals Data. All other outputs equal 0.',
    application: 'Direct one control line to one of four devices.',
    mistake: 'The selected address alone does not make the output high. It still depends on Data.',
    task: 'Wire each of the four decoded data paths to its numbered output.',
    checkpoint: {
      row: [1, 1, 1],
      output: 3,
      reason: 'Select 11 enables address 3, so high Data drives Y3.',
    },
    concept: {
      question: 'Which component group enables exactly one possible route?',
      choices: ['The data input alone', 'The two-bit decoder', 'All four output pins'],
      answer: 'The two-bit decoder',
      explanation:
        'Each decoded address is one enable. The corresponding AND gate then forwards Data.',
    },
  },
  'priority-encoder': {
    design: template(['D0', 'D1', 'D2', 'D3'], ({ inputs: [d0, d1, d2, d3], add }) => {
      const high = add('or', 'Code high bit', d3!, d2!)
      const low = add(
        'or',
        'Code low bit',
        d3!,
        add('and', 'Choose 1 over 0', d1!, add('not', 'D2 is inactive', d2!)),
      )
      const valid = add('or', 'Any input asserted', high, add('or', 'Lower pair active', d1!, d0!))
      return [
        ['Code 1', high],
        ['Code 0', low],
        ['Valid', valid],
      ]
    }),
    expected: (bits) => {
      const highest = bits.lastIndexOf(1)
      return highest < 0 ? [0, 0, 0] : [...written(highest, 2), 1]
    },
    buildGates: false,
    explanation:
      'When more than one input is high, the highest numbered input wins. Valid is 0 if no input is asserted and 1 otherwise.',
    expression: 'Priority is D3, D2, D1, D0. Code 1 and Code 0 encode the winning input number.',
    application: 'Choose the highest priority request from several devices.',
    mistake: 'Code 00 can mean D0 or no input. Check Valid before using the code.',
    task: 'Wire the high code bit, low code bit and validity indicator, then verify all 16 rows.',
    checkpoint: {
      row: [0, 1, 1, 0],
      output: 0,
      reason: 'D2 outranks D1. Code 10 has a high Code 1.',
    },
    concept: {
      question: 'If D1 and D3 are both high, which code wins?',
      choices: ['01', '10', '11'],
      answer: '11',
      explanation:
        'D3 has the highest priority. Its binary code is 11 even when a lower input is asserted.',
    },
  },
  'two-bit-comparator': {
    design: template(['A1', 'A0', 'B1', 'B0'], ({ inputs: [ah, al, bh, bl], add }) => {
      const equalHigh = add('xnor', 'High bits match', ah!, bh!)
      const greaterHigh = add('and', 'A high bit wins', ah!, add('not', 'Invert B1', bh!))
      const greaterLow = add('and', 'A low bit wins', al!, add('not', 'Invert B0', bl!))
      const tieBreak = add('and', 'Use low bit after tie', equalHigh, greaterLow)
      const greater = add('or', 'Greater result', greaterHigh, tieBreak)
      const equal = add('and', 'Equal result', equalHigh, add('xnor', 'Low bits match', al!, bl!))
      return [
        ['Greater', greater],
        ['Equal', equal],
        ['Less', add('nor', 'Less result', greater, equal)],
      ]
    }),
    expected: (bits) => {
      const a = unsigned(bits.slice(0, 2))
      const b = unsigned(bits.slice(2))
      return [bit(a > b), bit(a === b), bit(a < b)]
    },
    buildGates: false,
    explanation:
      'Compare the high bits first. Only when they match do the low bits decide. Both bit positions must match for Equal.',
    expression: 'Greater = High Greater OR (High Equal AND Low Greater).',
    application: 'Compare small addresses, counters or unsigned scores.',
    mistake: 'An asserted low bit cannot outweigh a high bit. Binary 10 is greater than 01.',
    task: 'Identify and wire Greater, Equal and Less from the two-bit comparison network.',
    checkpoint: {
      row: [1, 0, 0, 1],
      output: 0,
      reason: 'Binary 10 represents 2, which is greater than 1.',
    },
    concept: {
      question: 'When do the low bits determine the comparison?',
      choices: ['On every row', 'Only when the high bits match', 'Only when A0 is 1'],
      answer: 'Only when the high bits match',
      explanation: 'The high bit has twice the weight of the low bit for these unsigned values.',
    },
  },
  'ripple-carry-adder': {
    design: template(
      ['A3', 'A2', 'A1', 'A0', 'B3', 'B2', 'B1', 'B0'],
      ({ inputs, add, constant }) => {
        let carry = constant(0)
        const outputs: [string, string][] = []
        for (let index = 3; index >= 0; index--) {
          const [sum, next] = fullAdder(
            add,
            inputs[index]!,
            inputs[index + 4]!,
            carry,
            ' · ' + (3 - index),
          )
          outputs.unshift(['Sum ' + (3 - index), sum])
          carry = next
        }
        return [...outputs, ['Carry Out', carry]]
      },
    ),
    expected: (bits) => {
      const total = unsigned(bits.slice(0, 4)) + unsigned(bits.slice(4))
      return [...written(total % 16, 4), bit(total >= 16)]
    },
    buildGates: false,
    explanation:
      'Four full-adder stages add from the low bit (0) to the high bit (3). Each carry drives the next stage. The first stage starts with constant 0.',
    expression: 'A + B = 16 × Carry Out + unsigned Sum.',
    application: 'Build a four-bit arithmetic unit to add unsigned binary words.',
    mistake: 'The final carry is the fifth unsigned bit. Signed overflow uses a different rule.',
    task: 'Wire the four sum bits and the final carry. Check all 256 pairs of input values.',
    checkpoint: {
      row: [1, 1, 1, 1, 0, 0, 0, 1],
      output: 4,
      reason: '15 + 1 is 16. Every sum bit is 0 and Carry Out is 1.',
    },
    concept: {
      question: 'Where does the carry out of bit 0 go?',
      choices: ['Into bit 1', 'Back into bit 0', 'Straight to the last output in every circuit'],
      answer: 'Into bit 1',
      explanation:
        'A carry represents one unit of the next more significant position, so the next adder receives it.',
    },
  },
  'boolean-expression': {
    design: template(['A', 'B', 'C'], ({ inputs: [a, b, c], add }) => [
      [
        'Y',
        add(
          'and',
          'Both conditions met',
          add('or', 'Either request', a!, b!),
          add('not', 'No inhibit', c!),
        ),
      ],
    ]),
    expected: ([a, b, c]) => [bit((a === 1 || b === 1) && c === 0)],
    buildGates: true,
    explanation:
      'Start with the expression inside parentheses. OR produces the request signal. NOT C produces permission when C is low. AND combines request and permission.',
    expression: 'Y = (A OR B) AND NOT C.',
    application: 'Enable an action for either request only while the inhibit input is low.',
    mistake: 'NOT applies to C alone. Moving it around the entire expression changes the circuit.',
    task: 'Translate the expression into a gate network, then wire it to Y.',
    checkpoint: {
      row: [1, 0, 1],
      output: 0,
      reason: 'A produces a request, but C is high, so NOT C is low and Y stays low.',
    },
    concept: {
      question: 'What blocks the result even when both A and B request it?',
      choices: ['C is high', 'C is low', 'A OR B is high'],
      answer: 'C is high',
      explanation: 'A high C makes NOT C low. That forces the final AND output to 0.',
    },
  },
} satisfies Record<string, Lesson>
