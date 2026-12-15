import type { SqlLessonId } from './catalog'
import type { SqlCell } from './protocol'

type Query = { title: string; sql: string }
type Lesson = {
  explanation: string
  mistake: string
  sql: string
  stages?: Query[]
  examples?: Query[]
  verify?: string
  expected: SqlCell[][]
  answer: string
  prompt: string
  reason: string
  practice: { prompt: string; options: string[]; answer: string; explanation: string }
}

export const sqlLessons: Record<SqlLessonId, Lesson> = {
  'select-columns': {
    explanation:
      'SELECT chooses the output columns. DISTINCT keeps one row for each distinct selected combination. ORDER BY defines the order, and LIMIT keeps at most the requested number of rows.',
    mistake:
      'A query without ORDER BY does not promise any particular order. When several rows can tie, add another sort column if their relative order matters.',
    sql: `SELECT DISTINCT total_marks
FROM students
ORDER BY total_marks DESC
LIMIT 3;`,
    stages: [
      {
        title: 'Project the marks column',
        sql: 'SELECT total_marks FROM students ORDER BY student_id;',
      },
      {
        title: 'Remove duplicate marks and sort highest first',
        sql: 'SELECT DISTINCT total_marks FROM students ORDER BY total_marks DESC;',
      },
    ],
    expected: [[88], [78], [62]],
    answer: '88',
    prompt: 'What mark is in the first result row?',
    reason: 'Descending order puts 88 first. The two rows with 78 contribute one distinct mark.',
    practice: {
      prompt: 'What does LIMIT 3 do when a query matches two rows?',
      options: ['Return two rows', 'Add a NULL row', 'Return no rows'],
      answer: 'Return two rows',
      explanation: 'LIMIT is a maximum. It does not add rows.',
    },
  },
  'filter-rows': {
    explanation:
      'WHERE retains rows for which a condition is true. AND requires both sides, OR allows either side, and NOT negates a condition. Parentheses make the intended grouping clear.',
    mistake:
      'OR can widen a filter. Use parentheses to show which conditions belong together. Comparisons against NULL do not evaluate to true.',
    sql: `SELECT student_name, total_marks
FROM students
WHERE (department_id = 1 OR department_id = 2)
    AND NOT (total_marks < 75)
ORDER BY student_id;`,
    stages: [
      {
        title: 'Read the candidate rows',
        sql: 'SELECT student_id, student_name, department_id, total_marks FROM students ORDER BY student_id;',
      },
      {
        title: 'Keep rows in either department',
        sql: 'SELECT student_name, department_id, total_marks FROM students WHERE department_id = 1 OR department_id = 2 ORDER BY student_id;',
      },
    ],
    expected: [
      ['Anika', 78],
      ['Charu', 78],
      ['Esha', 88],
    ],
    answer: '3',
    prompt: 'How many students are in the result?',
    reason: 'Anika, Charu and Esha meet both the department and marks conditions.',
    practice: {
      prompt: 'Which operator requires both conditions to be true?',
      options: ['OR', 'AND', 'NOT'],
      answer: 'AND',
      explanation: 'AND keeps a row only when both conditions evaluate to true.',
    },
  },
  'group-rows': {
    explanation:
      'GROUP BY forms a group for each course. COUNT(*) counts rows. COUNT(score) counts only non-NULL scores. SUM and AVG use the available scores. HAVING filters the groups after aggregation.',
    mistake:
      'Use WHERE for individual rows and HAVING for conditions involving aggregate values. A missing score is not a zero.',
    sql: `SELECT
    course_id,
    COUNT(*) AS enrollment_count,
    COUNT(score) AS graded_count,
    SUM(score) AS total_score
FROM enrollments
GROUP BY course_id
HAVING COUNT(*) >= 3
ORDER BY course_id;`,
    stages: [
      {
        title: 'Read the rows that will form the groups',
        sql: 'SELECT course_id, student_id, score FROM enrollments ORDER BY course_id, student_id;',
      },
      {
        title: 'Compute a count and a total for each course',
        sql: 'SELECT course_id, COUNT(*) AS enrollment_count, COUNT(score) AS graded_count, SUM(score) AS total_score FROM enrollments GROUP BY course_id ORDER BY course_id;',
      },
    ],
    expected: [[10, 3, 2, 168]],
    answer: '168',
    prompt: 'What is the largest total score shown?',
    reason:
      'Only course 10 has at least three enrollments. It sums 80 and 88 for 168. The missing score affects neither the sum nor the graded count.',
    practice: {
      prompt: 'What does COUNT(score) return for scores 80, NULL and 88?',
      options: ['3', '2', '168'],
      answer: '2',
      explanation:
        'COUNT(score) skips NULL. COUNT(*) includes the enrollment row even if its score is missing.',
    },
    examples: [
      {
        title: 'Average score per course',
        sql: `SELECT course_id, AVG(score) AS average_score
FROM enrollments
GROUP BY course_id
ORDER BY course_id;`,
      },
    ],
  },
  'inner-join': {
    explanation:
      'INNER JOIN keeps matching pairs. The ON condition compares the student’s foreign key with the department’s primary key. Qualify a column with its table name when both tables could contain that column.',
    mistake:
      'A join without the intended key comparison can pair unrelated rows. A student without a matching department disappears from an inner join.',
    sql: `SELECT
    students.student_name,
    departments.department_name
FROM students
INNER JOIN departments
    ON students.department_id = departments.department_id
ORDER BY students.student_id;`,
    stages: [
      {
        title: 'Read the student foreign keys',
        sql: 'SELECT student_id, student_name, department_id FROM students ORDER BY student_id;',
      },
      {
        title: 'Find matching key pairs',
        sql: 'SELECT students.student_id, departments.department_id FROM students INNER JOIN departments ON students.department_id = departments.department_id ORDER BY students.student_id;',
      },
    ],
    expected: [
      ['Anika', 'Computing'],
      ['Biren', 'Computing'],
      ['Charu', 'Electronics'],
      ['Esha', 'Electronics'],
    ],
    answer: '4',
    prompt: 'How many students have a matching department?',
    reason: 'Four students have matching keys. Dev has a NULL department, so that row drops out.',
    practice: {
      prompt: 'How many pairs does a student produce here if their department key is NULL?',
      options: ['One', 'All departments', 'Zero'],
      answer: 'Zero',
      explanation: 'NULL cannot satisfy the equality in this ON clause.',
    },
  },
  'left-join': {
    explanation:
      'LEFT JOIN keeps every student from the left table. For a student without a matching department, the right-side columns are NULL. Use IS NULL to find missing values.',
    mistake:
      'A WHERE condition on a right-side column can discard the unmatched rows. Use IS NULL to test for a missing value.',
    sql: `SELECT
    students.student_name,
    departments.department_name
FROM students
LEFT JOIN departments
    ON students.department_id = departments.department_id
ORDER BY students.student_id;`,
    stages: [
      {
        title: 'Read every student on the left',
        sql: 'SELECT student_id, student_name, department_id FROM students ORDER BY student_id;',
      },
      {
        title: 'Match department keys and show the unmatched row',
        sql: 'SELECT students.student_id, departments.department_id FROM students LEFT JOIN departments ON students.department_id = departments.department_id ORDER BY students.student_id;',
      },
    ],
    expected: [
      ['Anika', 'Computing'],
      ['Biren', 'Computing'],
      ['Charu', 'Electronics'],
      ['Dev', null],
      ['Esha', 'Electronics'],
    ],
    answer: 'Dev',
    prompt: 'Which student appears with a NULL department name?',
    reason:
      'Dev appears because the left table is preserved. SQLite fills the unmatched department column with NULL.',
    practice: {
      prompt: 'Which predicate finds the unmatched department in this result?',
      options: [
        'department_id = NULL',
        'departments.department_id IS NULL',
        "department_id = 'NULL'",
      ],
      answer: 'departments.department_id IS NULL',
      explanation: 'IS NULL tests for a missing value. Equality with NULL yields unknown.',
    },
    examples: [
      {
        title: 'Find students without a department',
        sql: `SELECT students.student_name
FROM students
LEFT JOIN departments
    ON students.department_id = departments.department_id
WHERE departments.department_id IS NULL
ORDER BY students.student_id;`,
      },
      {
        title: 'Find unmatched rows on both sides',
        sql: `SELECT
    students.student_name,
    departments.department_name
FROM students
FULL OUTER JOIN departments
    ON students.department_id = departments.department_id
WHERE students.student_id IS NULL
    OR departments.department_id IS NULL
ORDER BY students.student_id;`,
      },
    ],
  },
  'edit-rows': {
    explanation:
      'INSERT adds a row. UPDATE changes selected rows. DELETE removes selected rows. Use Execute SQL to keep an edit. Try and roll back uses BEGIN and ROLLBACK so you can compare the trial result with the restored table.',
    mistake:
      'A missing WHERE clause makes UPDATE or DELETE apply to every row. Use the row’s primary key to target one record and reset the seed to start over.',
    sql: `UPDATE students
SET total_marks = 70
WHERE student_id = 2;`,
    verify: 'SELECT student_name, total_marks FROM students WHERE student_id = 2;',
    expected: [['Biren', 70]],
    answer: '70',
    prompt: 'What are Biren’s marks after the update?',
    reason: 'The WHERE clause identifies student 2. Only that row gets the new marks of 70.',
    practice: {
      prompt: 'How can you update just Biren’s row even if names repeat?',
      options: [
        'Leave out WHERE',
        'Filter on the primary key student_id',
        'Match every row with a non-NULL name',
      ],
      answer: 'Filter on the primary key student_id',
      explanation: 'A primary key identifies one record, while names can repeat.',
    },
    examples: [
      {
        title: 'Insert one student',
        sql: `INSERT INTO students (student_id, student_name, department_id, total_marks)
VALUES (6, 'Farah', 1, 73);`,
      },
      {
        title: 'Delete the added student',
        sql: `DELETE FROM students
WHERE student_id = 6;`,
      },
    ],
  },
  'table-constraints': {
    explanation:
      'CREATE TABLE defines the columns and their rules. A primary key identifies each row. A foreign key requires a matching parent when the value is present. NOT NULL requires a value, UNIQUE prevents duplicate values and CHECK verifies a condition.',
    mistake:
      'A foreign key and NOT NULL solve different problems. A nullable foreign key can be NULL. Use both when every child row needs a parent.',
    sql: `CREATE TABLE attendance (
    attendance_id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(student_id),
    session_code TEXT NOT NULL UNIQUE,
    minutes_present INTEGER NOT NULL CHECK (minutes_present BETWEEN 0 AND 60)
);`,
    verify: "SELECT name, pk FROM pragma_table_info('attendance') WHERE pk = 1;",
    expected: [['attendance_id', 1]],
    answer: 'attendance_id',
    prompt: 'Which column is the primary key of attendance?',
    reason: 'attendance_id is declared as the primary key. student_id links each row to a student.',
    practice: {
      prompt: 'Which constraint rejects minutes_present = 75?',
      options: ['UNIQUE', 'NOT NULL', 'CHECK'],
      answer: 'CHECK',
      explanation: 'The CHECK condition requires a value between 0 and 60.',
    },
    examples: [
      {
        title: 'Add valid attendance after creating the table',
        sql: `INSERT INTO attendance (attendance_id, student_id, session_code, minutes_present)
VALUES (1, 2, 'LAB-A', 55);`,
      },
    ],
  },
  'subquery-plan': {
    explanation:
      'A scalar subquery computes one value that the surrounding query can use. Here it computes the average mark. The SQLite plan can report table scans, index searches and subqueries.',
    mistake:
      'Do not assume an index will be used. Read the actual plan to see the planner’s decision for the current data and indexes.',
    sql: `SELECT student_name, total_marks
FROM students
WHERE total_marks > (
    SELECT AVG(total_marks)
    FROM students
)
ORDER BY total_marks DESC, student_id;`,
    expected: [
      ['Esha', 88],
      ['Anika', 78],
      ['Charu', 78],
    ],
    answer: '88',
    prompt: 'What is the highest mark above the overall average?',
    reason: 'The overall average is 71. Esha’s 88 is the highest mark above that threshold.',
    practice: {
      prompt: 'What does a planner SEARCH line usually indicate?',
      options: [
        'A lookup using a key or index',
        'Every result row before it was emitted',
        'An SQLite syntax error',
      ],
      answer: 'A lookup using a key or index',
      explanation:
        'SEARCH describes how the planner can find matching rows. It is a plan for access, without a record of actual row visits.',
    },
    examples: [
      {
        title: 'Create a marks index, then rerun the SELECT',
        sql: 'CREATE INDEX students_by_marks ON students (total_marks);',
      },
    ],
  },
}
