import { validConfiguration } from './protocol'

const topics = {
  'select-columns': [
    'Select, sort and limit',
    'Identify which distinct mark appears first after sorting.',
  ],
  'filter-rows': ['Filter rows', 'Run a filter and identify how many students satisfy it.'],
  'group-rows': [
    'Aggregate and group',
    'Use GROUP BY and HAVING to identify the largest displayed group total.',
  ],
  'inner-join': ['Inner join', 'Identify how many students have a matching department.'],
  'left-join': [
    'Left join and NULL',
    'Identify the student kept in the result without a department.',
  ],
  'edit-rows': [
    'Insert, update and delete',
    'Update the intended student and check the resulting marks.',
  ],
  'table-constraints': [
    'Create tables and constraints',
    'Create an attendance table and identify the rule protecting repeated IDs.',
  ],
  'subquery-plan': [
    'Subqueries and query plans',
    'Use a subquery and identify the highest mark above the overall average.',
  ],
} as const

export type SqlLessonId = keyof typeof topics

export function isSqlLesson(id: string): id is SqlLessonId {
  return Object.hasOwn(topics, id)
}

export const sqlExperiments = (Object.keys(topics) as SqlLessonId[]).map((id) => ({
  labId: 'databases' as const,
  id,
  title: topics[id][0],
  objectives: [topics[id][1]],
  configurationVersion: 1,
  validateConfiguration: validConfiguration,
}))
