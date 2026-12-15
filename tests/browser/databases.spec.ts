import { expect, test } from '@playwright/test'
import { missingConfigUrl } from '../../playwright.config'
import { anotherUser, mockApi, password, signIn, user } from './mock-api'

const lab = '/laboratories/databases'

test('SQLite guest workbench loads WASM lazily and explains real rows on a narrow viewport', async ({
  page,
}) => {
  const wasm: string[] = []
  const errors: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.wasm')) wasm.push(request.url())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 360, height: 760 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(missingConfigUrl + lab)
  await expect(page.getByRole('link', { name: 'Filter rows' })).toBeVisible()
  expect(wasm).toEqual([])
  const start = performance.now()
  await page.getByRole('link', { name: 'Filter rows' }).click()
  const execute = page.getByRole('button', { name: 'Execute SQL' })
  await expect(execute).toBeEnabled()
  const coldMs = performance.now() - start
  expect(wasm).toHaveLength(1)
  expect(new URL(wasm[0]!).origin).toBe(missingConfigUrl)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const editor = page.getByRole('textbox', { name: 'SQLite statement' })
  const startRun = performance.now()
  await editor.press('Control+Enter')
  const result = page.getByRole('tabpanel', { name: 'Result' })
  await expect(result.getByText('Esha', { exact: true })).toBeVisible()
  const warmMs = performance.now() - startRun
  console.log(
    `SQLite local browser smoke: click-to-ready ${coldMs.toFixed(0)} ms, keyboard-to-visible-result ${warmMs.toFixed(0)} ms.`,
  )
  await expect(result.getByText('3 rows returned.')).toBeVisible()
  await page.getByRole('tab', { name: 'Logical walkthrough' }).click()
  await expect(page.getByRole('table', { name: 'Read the candidate rows' })).toBeVisible()
  await page.getByRole('tab', { name: 'Query plan' }).click()
  await expect(page.getByRole('table', { name: 'EXPLAIN QUERY PLAN output' })).toBeVisible()
  await page.getByRole('tab', { name: 'Practice' }).click()
  const answer = page.getByLabel('How many students are in the result?')
  await answer.fill('2')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText(/Try again.*Anika, Charu and Esha/)).toBeVisible()
  await answer.fill('3')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await page.getByRole('combobox', { name: /requires both conditions/ }).selectOption('AND')
  await page.getByRole('button', { name: 'Check practice answer' }).click()
  await expect(page.getByText(/Correct\. AND keeps a row/)).toBeVisible()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)

  await editor.fill('SELECT course_name FROM courses ORDER BY course_id;')
  await execute.click()
  await page.getByRole('tab', { name: 'Result', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Digital Logic' })).toBeVisible()
  await page.reload()
  await expect(editor).toHaveValue('SELECT course_name FROM courses ORDER BY course_id;')
  expect(errors).toEqual([])
})

test('SQLite keeps native errors recoverable, supports rollback and recreates a stopped worker', async ({
  page,
}) => {
  await page.goto(missingConfigUrl + lab + '/edit-rows')
  const editor = page.getByRole('textbox', { name: 'SQLite statement' })
  const execute = page.getByRole('button', { name: 'Execute SQL' })
  await page.getByRole('button', { name: 'Try and roll back' }).click()
  await expect(page.getByText(/SQLite rolled back the trial/)).toBeVisible()
  await page.getByRole('tab', { name: 'Tables' }).click()
  await page.getByRole('button', { name: 'Browse students' }).click()
  await expect(page.getByRole('row', { name: /2 Biren 1 62/ })).toBeVisible()
  await page.getByRole('tab', { name: 'Result', exact: true }).click()
  await editor.fill('SELECT FROM students;')
  await execute.click()
  await expect(page.getByRole('alert')).toContainText(/syntax error/i)
  await editor.fill('UPDATE students SET total_marks = 70 WHERE student_id = 2;')
  await execute.click()
  await expect(page.getByText('Affected rows 1')).toBeVisible()
  const crossJoin = Array.from({ length: 12 }, (_, index) => `students AS group_${index}`).join(
    ' CROSS JOIN ',
  )
  await editor.fill('SELECT COUNT(*) FROM ' + crossJoin + ';')
  await execute.click()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(execute).toBeEnabled()
  await expect(
    page.getByText(/Execution cancelled. The original database was restored/),
  ).toBeVisible()

  await editor.fill('SELECT student_name, total_marks FROM students WHERE student_id = 2;')
  await execute.click()
  await expect(page.getByRole('row', { name: 'Biren 62' })).toBeVisible()
  await editor.fill('SELECT COUNT(*) FROM ' + crossJoin + ';')
  await execute.click()
  await expect(page.getByText(/exceeded the execution deadline.*original database/)).toBeVisible()
  await expect(execute).toBeEnabled()
  await editor.fill('SELECT 42 AS result;')
  await execute.click()
  await expect(page.getByRole('cell', { name: '42' })).toBeVisible()
})

test('SQL account saves require consent and progress can retry independently of SQL text', async ({
  page,
}) => {
  let fails = true
  const calls = await mockApi(page, { progressError: () => fails })
  const metadata = () =>
    calls.filter((call) => call.path.endsWith('/experiment_progress') && call.payload.user_id)
  const saves = () =>
    calls.filter((call) => call.path.endsWith('/saved_experiments') && call.payload.configuration)
  const editor = page.getByRole('textbox', { name: 'SQLite statement' })
  await page.goto(lab + '/select-columns')
  await editor.fill('SELECT 9 AS guest_value;')
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/select-columns')
  await expect(editor).toHaveValue(/SELECT DISTINCT total_marks/)
  await expect(page.getByRole('button', { name: 'Execute SQL' })).toBeEnabled()
  expect(metadata()).toHaveLength(0)
  await page.getByRole('button', { name: 'Execute SQL' }).click()
  await page.getByRole('tab', { name: 'Practice' }).click()
  await expect.poll(() => metadata().length).toBeGreaterThan(0)
  await page.context().setOffline(true)
  await page.getByLabel('What mark is in the first result row?').fill('88')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await expect.poll(() => metadata().length).toBeGreaterThan(0)
  expect(metadata()[0]?.payload).not.toHaveProperty('configuration')
  expect(JSON.stringify(metadata()[0]?.payload)).not.toContain('SELECT')
  await expect(page.getByRole('button', { name: 'Retry progress sync' })).toBeVisible()
  fails = false
  await page.context().setOffline(false)
  await expect.poll(() => metadata().some((call) => call.payload.completed_at)).toBe(true)
  await expect(page.getByRole('button', { name: 'Retry progress sync' })).toHaveCount(0)
  const authored = 'SELECT 17 AS account_value;'
  await editor.fill(authored)
  expect(saves()).toHaveLength(0)
  await page.getByRole('button', { name: 'Save to account', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: /Upload this configuration/ })
  await expect(dialog).toContainText('SQL text and seed version')
  expect(saves()).toHaveLength(0)
  await dialog.getByRole('button', { name: 'Save to account' }).click()
  await expect.poll(() => saves().length).toBe(1)
  expect(saves()[0]?.payload).toMatchObject({
    lab_id: 'databases',
    user_id: user.id,
    configuration: { seedVersion: 1, sql: authored },
  })
  await page.goto('/dashboard')
  await expect(page.getByText(/1 \/ 8 ·/)).toBeVisible()
  await page.goto('/saved-experiments')
  await page.getByRole('link', { name: 'Open configuration' }).click()
  await expect(editor).toHaveValue(authored)

  await page.goto('/profile')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto(lab + '/select-columns')
  await expect(editor).toHaveValue('SELECT 9 AS guest_value;')
  await page.goto('/login')
  await signIn(page, password, anotherUser.email)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/select-columns')
  await expect(editor).toHaveValue(/SELECT DISTINCT total_marks/)
})
