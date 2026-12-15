import initSqlJs from 'sql.js'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { SqlEngine } from '../../src/labs/databases/engine'
import { sqlLessons } from '../../src/labs/databases/lessons'
import { RESULT_ROWS, RUN_DEADLINE, validRequest } from '../../src/labs/databases/protocol'
import { SqlWorkerClient } from '../../src/labs/databases/worker-client'

let engine: SqlEngine
beforeAll(async () => {
  engine = new SqlEngine(await initSqlJs())
})
beforeEach(() => engine.reset())

it('executes all eight guided statements against independently specified expected results', () => {
  const fixtures = [
    ['select-columns', [[88], [78], [62]]],
    [
      'filter-rows',
      [
        ['Anika', 78],
        ['Charu', 78],
        ['Esha', 88],
      ],
    ],
    ['group-rows', [[10, 3, 2, 168]]],
    [
      'inner-join',
      [
        ['Anika', 'Computing'],
        ['Biren', 'Computing'],
        ['Charu', 'Electronics'],
        ['Esha', 'Electronics'],
      ],
    ],
    [
      'left-join',
      [
        ['Anika', 'Computing'],
        ['Biren', 'Computing'],
        ['Charu', 'Electronics'],
        ['Dev', null],
        ['Esha', 'Electronics'],
      ],
    ],
    ['edit-rows', [['Biren', 70]]],
    ['table-constraints', [['attendance_id', 1]]],
    [
      'subquery-plan',
      [
        ['Esha', 88],
        ['Anika', 78],
        ['Charu', 78],
      ],
    ],
  ] as const
  for (const [id, rows] of fixtures) {
    const { outcome } = engine.run(sqlLessons[id].sql, id)
    expect(outcome.result?.rows, id).toEqual(rows)
    expect(outcome.checkpoint, id).toBe(true)
  }
})

it('builds the walkthrough from current data and preserves duplicates and NULL', () => {
  const before = engine.run(sqlLessons['left-join'].sql, 'left-join').outcome
  expect(before.walkthrough[1]?.result.rows).toContainEqual([4, null])
  expect(before.plan?.rows.length).toBeGreaterThan(0)
  engine.run('UPDATE students SET department_id = 2 WHERE student_id = 4;', '')
  const after = engine.run(sqlLessons['left-join'].sql, 'left-join').outcome
  expect(after.walkthrough[1]?.result.rows).toContainEqual([4, 2])
  expect(after.result?.rows).toContainEqual(['Dev', 'Electronics'])
  expect(after.checkpoint).toBe(false)
  const duplicates = engine.run(
    'SELECT total_marks FROM students WHERE total_marks = 78;',
    '',
  ).outcome
  expect(duplicates.result?.rows).toEqual([[78], [78]])
  const count = engine.run('SELECT COUNT(*), COUNT(score) FROM enrollments;', '').outcome
  expect(count.result?.rows).toEqual([[5, 4]])
  expect(count.walkthrough).toEqual([])
})

it('commits successful edits, rolls back failure and resets to the seed', () => {
  const table = engine.run(sqlLessons['table-constraints'].sql, 'table-constraints')
  expect(table.schema.find((entry) => entry.name === 'attendance')?.foreignKeys).toEqual([
    { from: 'student_id', table: 'students', column: 'student_id' },
  ])
  const insert =
    'INSERT INTO attendance (attendance_id, student_id, session_code, minutes_present) VALUES '
  expect(engine.run(insert + "(1, 1, 'LAB-A', 60);", '').outcome.affected).toBe(1)
  expect(() => engine.run(insert + "(2, 2, 'LAB-B', 45), (3, 3, 'LAB-C', 65);", '')).toThrow(
    /CHECK constraint failed/,
  )
  expect(() => engine.run(insert + "(2, 99, 'LAB-B', 45);", '')).toThrow(/FOREIGN KEY/)
  expect(() => engine.run(insert + "(2, 2, 'LAB-A', 45);", '')).toThrow(/UNIQUE constraint failed/)
  expect(() => engine.run(insert + "(1, 2, 'LAB-B', 45);", '')).toThrow(/UNIQUE constraint failed/)
  expect(() => engine.run(insert + "(2, NULL, 'LAB-B', 45);", '')).toThrow(/NOT NULL/)
  expect(engine.inspect('attendance').rows).toEqual([[1, 1, 'LAB-A', 60]])
  expect(engine.run('DELETE FROM attendance WHERE attendance_id = 1;', '').outcome.affected).toBe(1)
  expect(engine.inspect('attendance').rows).toEqual([])
  expect(engine.reset().schema.map(({ name }) => name)).toEqual([
    'courses',
    'departments',
    'enrollments',
    'students',
  ])
  expect(engine.inspect('students').rows).toHaveLength(5)
})

it('runs a real rollback trial and keeps the previously committed snapshot', () => {
  const lesson = sqlLessons['edit-rows']
  const outcome = engine.run(lesson.sql, 'edit-rows', true).outcome
  expect(outcome.rolledBack).toBe(true)
  expect(outcome.affected).toBe(1)
  expect(outcome.result?.rows).toEqual([['Biren', 70]])
  expect(outcome.checkpoint).toBe(false)
  expect(
    engine
      .inspect('students')
      .rows.find(([id]) => id === 2)
      ?.at(-1),
  ).toBe(62)
})

it('executes schema changes, indexes and native planner diagnostics', () => {
  engine.run('CREATE TABLE projects (project_id INTEGER PRIMARY KEY);', '')
  engine.run('ALTER TABLE projects ADD COLUMN project_name TEXT;', '')
  expect(engine.inspect('projects').columns).toEqual(['project_id', 'project_name'])
  engine.run('DROP TABLE projects;', '')
  expect(() => engine.inspect('projects')).toThrow(/Unknown table/)
  engine.run('CREATE INDEX students_by_marks ON students (total_marks);', '')
  const plan = engine.run('SELECT student_name FROM students WHERE total_marks = 78;', '').outcome
    .plan
  expect(plan?.rows.flat().join(' ')).toContain('students_by_marks')
  engine.run('DROP INDEX students_by_marks;', '')
})

it('limits results and statements and preserves native errors inside the subset', () => {
  const result = engine.run(
    'SELECT students.total_marks FROM students CROSS JOIN departments CROSS JOIN courses CROSS JOIN enrollments CROSS JOIN students AS classmates;',
    '',
  ).outcome.result
  expect(result?.rows).toHaveLength(RESULT_ROWS)
  expect(result?.truncated).toBe(true)
  expect(() => engine.run('SELECT ' + ' '.repeat(8192), '')).toThrow(/8 KiB/)
  expect(() => engine.run('SELECT FROM students;', '')).toThrow(/syntax error/)
  expect(() => engine.run('SELECT 1; SELECT 2;', '')).toThrow(/one SQL statement/)
  expect(() => engine.run('PRAGMA foreign_keys;', '')).toThrow(/supported/)
  expect(() =>
    engine.run('CREATE VIEW course_names AS SELECT course_name FROM courses;', ''),
  ).toThrow(/supported/)
  expect(() => engine.run('SELECT RANDOMBLOB(8);', '')).toThrow(/supported subset/)
  expect(engine.run("SELECT 'seat; desk'; -- one statement", '').outcome.result?.rows).toEqual([
    ['seat; desk'],
  ])
  expect(engine.run('SELECT 9007199254740993;', '').outcome.result?.rows).toEqual([
    ['9007199254740993'],
  ])
})

it('bounds the worker protocol and ignores stale replies after termination', async () => {
  expect(validRequest({ id: 1, kind: 'reset' })).toBe(true)
  expect(validRequest({ id: 1, kind: 'reset', extra: true })).toBe(false)
  expect(validRequest({ id: 0, kind: 'run', sql: 'SELECT 1;', lesson: 'filter-rows' })).toBe(false)
  expect(validRequest({ id: 9, kind: 'run', sql: 'x'.repeat(8193), lesson: 'filter-rows' })).toBe(
    false,
  )
  vi.useFakeTimers()
  try {
    const worker = {
      postMessage: vi.fn(),
      terminate: vi.fn(),
      onmessage: null as ((event: unknown) => void) | null,
    }
    const client = new SqlWorkerClient(worker as unknown as Worker)
    const result = client.send({ kind: 'run', sql: 'SELECT 1;', lesson: 'filter-rows' })
    worker.onmessage?.({ data: { id: 2, kind: 'ready' } })
    const rejected = expect(result).rejects.toThrow(/deadline/)
    await vi.advanceTimersByTimeAsync(RUN_DEADLINE)
    await rejected
    expect(worker.terminate).toHaveBeenCalledOnce()
    worker.onmessage?.({ data: { id: 1, kind: 'ready' } })
    await expect(client.send({ kind: 'reset' })).rejects.toThrow(/unavailable/)
  } finally {
    vi.useRealTimers()
  }
})

it('bounds output bytes and database growth without keeping a partial insert', () => {
  const from =
    'FROM students CROSS JOIN courses CROSS JOIN enrollments CROSS JOIN departments CROSS JOIN students AS classmates;'
  const text = "'" + 'x'.repeat(7000) + "'"
  const result = engine.run('SELECT ' + text + ' AS note ' + from, '').outcome.result
  expect(result?.truncated).toBe(true)
  expect(result?.rows.length).toBeLessThan(RESULT_ROWS)
  engine.run('CREATE TABLE notes (note TEXT);', '')
  expect(() => engine.run('INSERT INTO notes SELECT ' + text + ' ' + from, '')).toThrow(
    /full|memory/i,
  )
  expect(engine.inspect('notes').rows).toEqual([])
})

it('supports outer joins that retain unmatched departments and students', () => {
  const result = engine.run(
    `SELECT students.student_name, departments.department_name
FROM students
FULL OUTER JOIN departments ON students.department_id = departments.department_id
WHERE students.student_id IS NULL OR departments.department_id IS NULL
ORDER BY students.student_id;`,
    '',
  ).outcome.result
  expect(result?.rows).toEqual([
    [null, 'Design'],
    ['Dev', null],
  ])
})
