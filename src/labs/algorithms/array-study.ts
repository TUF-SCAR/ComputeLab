import type { ArrayExperimentId } from './array-engine'

type Question = {
  prompt: string
  choices: readonly [string, string, string]
  correct: 0 | 1 | 2
  explanation: string
}

type Study = {
  prerequisites: string
  example: string
  reasoning: string
  mistake: string
  questions: readonly [Question, Question, Question]
}

function question(
  prompt: string,
  choices: Question['choices'],
  correct: Question['correct'],
  explanation: string,
): Question {
  return { prompt, choices, correct, explanation }
}

export const arrayStudy = {
  'bubble-sort': {
    prerequisites: 'Zero-based indices, loops, comparisons, and exchanging two values.',
    example: 'Sort scores [5, 2, 4] in ascending order. The first pass produces [2, 4, 5].',
    reasoning:
      'A larger value moves one slot to the right each time it is exchanged. By the end of a pass, the largest remaining value has reached its final slot.',
    mistake:
      'Reset the changed flag at the start of every pass. Swap only when the left key is strictly greater to preserve the order of equal keys.',
    questions: [
      question(
        'What is the array after the first full pass on [4, 1, 3, 2]?',
        ['[1, 3, 2, 4]', '[1, 2, 3, 4]', '[1, 4, 3, 2]'],
        0,
        'The 4 moves past 1, 3, and 2. One pass settles the maximum, leaving the rest for later passes.',
      ),
      question(
        'How many key comparisons are made on an already sorted array of five values?',
        ['0', '4', '10'],
        1,
        'The first pass checks the four neighboring pairs. With zero swaps, the early-exit flag ends the sort.',
      ),
      question(
        'What can happen if the swap test changes from > to >=?',
        [
          'The sort starts returning descending order.',
          'The algorithm uses a second array.',
          'Equal items can change their relative order.',
        ],
        2,
        'Using >= allows an exchange between equal neighbors, which loses the stability guarantee.',
      ),
    ],
  },
  'selection-sort': {
    prerequisites: 'Zero-based indices, scanning a range, and exchanging two values.',
    example:
      'Order four cards [7, 3, 5, 1]. The first pass places the 1 at the beginning with one exchange.',
    reasoning:
      'Scanning the entire unsorted suffix finds a minimum that belongs at its first position. Later passes only touch positions to its right.',
    mistake:
      'Save the index of the minimum during the scan and exchange once after the scan. A single non-adjacent exchange can reorder equal keys.',
    questions: [
      question(
        'What is the first pass result for [7, 3, 5, 1]?',
        ['[3, 5, 1, 7]', '[1, 3, 5, 7]', '[1, 5, 3, 7]'],
        1,
        'The scan finds 1 at index 3. Exchanging it with index 0 leaves the middle pair in its original order.',
      ),
      question(
        'How many key comparisons does this version make on four already sorted values?',
        ['3', '4', '6'],
        2,
        'The suffix scans compare 3, then 2, then 1 candidate. Sorted input avoids swaps but still requires each scan.',
      ),
      question(
        'Sort [2ₐ, 2ᵦ, 1], where the two 2s have equal keys. Which order results?',
        ['[1, 2ᵦ, 2ₐ]', '[1, 2ₐ, 2ᵦ]', '[2ₐ, 1, 2ᵦ]'],
        0,
        'The first swap moves 2ₐ to the end. The next scan leaves the equal pair in its new order, demonstrating instability.',
      ),
    ],
  },
  'insertion-sort': {
    prerequisites: 'Array indices, loops, and the idea of a sorted prefix.',
    example:
      'Insert a new score 5 into the sorted prefix [2, 4, 7]. Shift 7 right and place 5 in the gap.',
    reasoning:
      'The prefix already has its values in order. Once the held key belongs after its predecessor, putting it in the gap extends the sorted prefix by one position.',
    mistake:
      'Hold the key before shifting to avoid overwriting it. Shift strictly larger values so equal keys stay in their original order.',
    questions: [
      question(
        'When inserting 5 into the sorted prefix [2, 4, 7], which keys shift right?',
        ['2 and 4', '7 only', '4 and 7'],
        1,
        'Only 7 is larger than 5. The scan stops when its predecessor is 4.',
      ),
      question(
        'Which input generally produces the most shifts for n distinct keys?',
        ['Descending', 'Ascending', 'Any order gives the same count'],
        0,
        'On descending input, each new key is smaller than every key in the current prefix. Those keys all shift.',
      ),
      question(
        'How much auxiliary space does this version require apart from the input?',
        ['Θ(log n)', 'Θ(n)', 'Θ(1)'],
        2,
        'It holds one key and a few indices while shifting values inside the same array.',
      ),
    ],
  },
  'merge-sort': {
    prerequisites:
      'Array ranges, recursion and its base case, and comparing the first unmerged elements.',
    example:
      'Merge two name-sorted class lists. Take an equal name from the left list first to preserve the original order of ties.',
    reasoning:
      'The first remaining value of each sorted half is its smallest remaining value. Choosing the smaller of those two heads gives the next output in order.',
    mistake:
      'Handle an exhausted half before reading its head. Taking an equal key from the right first can reverse equal items across halves.',
    questions: [
      question(
        'The left half is [2ₐ, 4] and the right half is [2ᵦ, 3]. Which item is written first?',
        ['3', '2ᵦ', '2ₐ'],
        2,
        'Equal heads are resolved in favor of the left half. This preserves the original order of the two 2s.',
      ),
      question(
        'When the left half is exhausted, what happens next?',
        [
          'Copy the remaining right half in order.',
          'Compare each right value against the last left value.',
          'Start the merge over.',
        ],
        0,
        'The right half is already sorted and all remaining values come from it. No more key comparisons are needed.',
      ),
      question(
        'Why does this version take Θ(n log n) time even if the input is already sorted?',
        [
          'It searches each half with binary search.',
          'It still splits and copies or writes Θ(n) values at each merge level.',
          'It compares every possible pair.',
        ],
        1,
        'This version always merges after recursively sorting, with Θ(log n) levels and Θ(n) combined work per level.',
      ),
    ],
  },
  'quick-sort': {
    prerequisites: 'Array ranges, exchanges, and recursion including a base case.',
    example:
      'Partition stock quantities [4, 1, 3, 2] around the last quantity. The pivot 2 ends up between 1 and the larger quantities.',
    reasoning:
      'The boundary tracks the end of the region strictly below the pivot. Placing the pivot there gives it a final position, so the two sides can be sorted separately.',
    mistake:
      'Exclude the settled pivot from both recursive ranges. This version sends keys equal to the pivot to the right, so heavy duplication can produce very uneven partitions.',
    questions: [
      question(
        'Where does the first pivot finish partitioning [4, 1, 3, 2]?',
        ['Index 0', 'Index 1', 'Index 3'],
        1,
        'Only 1 is strictly below the pivot 2, so exactly one item precedes the pivot.',
      ),
      question(
        'Where do the other keys go in the first partition of [5, 5, 5, 5]?',
        ['To the right of the pivot', 'Evenly to either side', 'To the left of the pivot'],
        0,
        'No key is strictly smaller, so the pivot goes to index 0 and the other equal keys remain to its right.',
      ),
      question(
        'What time and stack space can this last-pivot version use on ascending input?',
        [
          'Θ(n log n) time and Θ(log n) stack',
          'Θ(n) time and Θ(1) stack',
          'Θ(n²) time and Θ(n) stack',
        ],
        2,
        'The largest key is chosen every time. Each partition scans about one fewer key, and the recursive calls form a long chain.',
      ),
    ],
  },
  'heap-sort': {
    prerequisites: 'Complete binary trees, zero-based array indices, and exchanging values.',
    example:
      'Sort scores in a fixed array by moving each maximum from the heap root to the end of the active range.',
    reasoning:
      'Each max-heap parent is at least as large as its children, so the root contains a maximum. Sifting restores the heap after an extraction, leaving the settled suffix untouched.',
    mistake:
      'Shrink the active range before sifting. A child index must be inside the heap, even when its array slot still exists in the sorted suffix.',
    questions: [
      question(
        'Which position contains a maximum immediately after building a max heap?',
        ['Index 0', 'The final index', 'The last parent'],
        0,
        'Each parent is at least as large as either child, so every path from the root reaches values no greater than the root.',
      ),
      question(
        'After swapping the root with the last slot in the active heap, what should happen?',
        [
          'Rebuild using the entire array.',
          'Sift from the extracted slot.',
          'Exclude that slot and sift from the root.',
        ],
        2,
        'The extracted maximum is settled. The replacement at the root may be smaller than its children in the remaining heap.',
      ),
      question(
        'Why is an all-equal input a Θ(n) best case for this version?',
        [
          'It returns as soon as it finds a duplicate.',
          'Every sift stops without descending.',
          'It copies the array into a second heap.',
        ],
        1,
        'No child is strictly larger than its parent. The build and extraction loops still run, with constant work per sift.',
      ),
    ],
  },
  'linear-search': {
    prerequisites: 'Zero-based indices, equality, and looping over a list.',
    example:
      'Find the first arrival of bus 8 in an unsorted list [4, 8, 1, 8]. The first match is at index 1.',
    reasoning:
      'After each mismatch, all earlier positions have been ruled out. The first match is therefore the earliest in the original list.',
    mistake:
      'Report the index when a match is found. Return the missing result only after checking every candidate.',
    questions: [
      question(
        'What index is returned when looking for 8 in [4, 8, 1, 8]?',
        ['3', '1', '8'],
        1,
        'The search tests index 0, then stops at the match at zero-based index 1.',
      ),
      question(
        'How many key comparisons are needed to report a missing target in six values?',
        ['6', '1', '3'],
        0,
        'Without a match or an ordering guarantee, every element must be checked.',
      ),
      question(
        'Why might linear search suit a one-off lookup in unsorted data?',
        [
          'It always finishes in constant time.',
          'It rules out half the array each step.',
          'It can search directly and preserve original indices.',
        ],
        2,
        'Linear search needs only equality. Sorting first costs extra work and can change the positions you are trying to report.',
      ),
    ],
  },
  'binary-search': {
    prerequisites: 'An ascending array, zero-based indices, and inclusive left and right bounds.',
    example:
      'Find the first occurrence of a repeated score in an ascending results list such as [2, 5, 5, 9].',
    reasoning:
      'When the midpoint value is too small, everything to its left is too small as well. On equality, remember that index and continue left to look for an earlier match.',
    mistake:
      'Keep the midpoint as a candidate on equality. Returning immediately can skip an earlier duplicate. Applying the method to unsorted data can discard a match.',
    questions: [
      question(
        'In [1, 3, 3, 3, 8], the first midpoint is index 2 and matches 3. What happens?',
        ['Return 2.', 'Search indices 3–4.', 'Keep 2 as a candidate and search indices 0–1.'],
        2,
        'A later index cannot improve the answer. An earlier 3 can appear in the left half, which gives the final answer of 1.',
      ),
      question(
        'What should this lesson do with input [2, 1, 3]?',
        [
          'Reject it as unsorted.',
          'Sort it automatically and report new indices.',
          'Search it the same way as sorted data.',
        ],
        0,
        'The comparisons only justify discarding half of the range when the values are ascending. Sorting would change the supplied positions.',
      ),
      question(
        'What is the worst-case time when this lesson must validate ascending order first?',
        ['Θ(log n)', 'Θ(n)', 'Θ(n log n)'],
        1,
        'The validation can inspect every neighboring pair in Θ(n), followed by the Θ(log n) first-match loop. The validation dominates.',
      ),
    ],
  },
} satisfies Record<ArrayExperimentId, Study>
