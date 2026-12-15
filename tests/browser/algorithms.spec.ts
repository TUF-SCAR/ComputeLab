import { expect, test } from '@playwright/test'
import { missingConfigUrl } from '../../playwright.config'
import { anotherUser, mockApi, password, signIn, user } from './mock-api'

const lab = '/laboratories/algorithms'

test('array study tabs switch and copy code, explain both answers, and leave progress unchanged', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  let copied = ''
  await page.exposeFunction('captureCode', (code: string) => {
    copied = code
  })
  await page.addInitScript(() => {
    const capture = (window as unknown as { captureCode: (code: string) => Promise<void> })
      .captureCode
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: capture } })
  })
  await page.goto(missingConfigUrl + lab + '/bubble-sort')
  await expect(page.getByText('Why it works', { exact: true })).toBeVisible()
  const learn = page.getByRole('tab', { name: 'Learn' })
  await learn.focus()
  await learn.press('ArrowRight')
  const implementation = page.getByRole('tabpanel', { name: 'Implementation' })
  await expect(implementation.getByLabel('C example code')).toContainText('void bubble_sort')
  await expect(implementation.getByLabel('C example code')).toContainText('int main(void)')
  await expect(implementation.getByText('[-1, 2, 4, 4]', { exact: true })).toBeVisible()
  await implementation.getByLabel('Language').selectOption('python')
  const code = implementation.getByLabel('Python example code')
  await expect(code).toContainText('def bubble_sort')
  await implementation.getByRole('button', { name: 'Copy code' }).click()
  await expect(implementation.getByRole('status')).toHaveText('Python code copied.')
  expect(copied).toBe(await code.textContent())
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)

  await page.getByRole('tab', { name: 'Practice' }).click()
  const practice = page.getByRole('tabpanel', { name: 'Practice' })
  await expect(practice.getByRole('group')).toHaveCount(3)
  const first = practice.getByRole('group', { name: /first full pass/ })
  await first.getByRole('radio', { name: '[1, 2, 3, 4]', exact: true }).check()
  await first.getByRole('button').click()
  await expect(first.getByRole('status')).toContainText('Incorrect. The 4 moves past')
  await first.getByRole('radio', { name: '[1, 3, 2, 4]', exact: true }).check()
  await first.getByRole('button').click()
  await expect(first.getByRole('status')).toContainText('Correct. The 4 moves past')
  await expect(page.getByText('Completed for this profile.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await page.getByLabel(/final zero-based index/).fill('2')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
})

test('a fresh device sees existing account completion without recording a new visit', async ({
  page,
}) => {
  const calls = await mockApi(page, { completedExperiment: 'bubble-sort' })
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/bubble-sort')
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await page.goto(lab + '/selection-sort')
  await expect(page.getByRole('heading', { name: 'Array visualization' })).toBeVisible()
  await expect(page.getByText('Completed for this profile.')).toHaveCount(0)
  expect(
    calls.filter((call) => call.path.endsWith('/experiment_progress') && call.payload.user_id),
  ).toHaveLength(0)
})

test('playing, editing, and leaving a trace dispose its playback timer', async ({ page }) => {
  await page.clock.install()
  await page.goto(missingConfigUrl + lab + '/bubble-sort')
  const field = page.getByLabel('Values (comma-separated)')
  const stage = page.getByRole('region', { name: 'Playback', exact: true })
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await stage.getByLabel('Speed').selectOption('4')
  await stage.getByRole('button', { name: 'Play', exact: true }).click()
  await page.clock.runFor(163)
  await expect(stage.getByText(/Step [1-9]\d* of/)).toBeVisible()
  await stage.getByRole('button', { name: 'Pause', exact: true }).click()
  const paused = await stage.getByRole('slider').getAttribute('aria-valuetext')
  await page.clock.runFor(650)
  await expect(stage.getByRole('slider')).toHaveAttribute('aria-valuetext', paused!)
  await stage.getByRole('button', { name: 'Play', exact: true }).click()
  await field.fill('2, 1')
  await expect(stage).toHaveCount(0)
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await page.clock.runFor(650)
  await expect(stage.getByText(/Step 0 of/)).toBeVisible()
  await stage.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('link', { name: '← Algorithms and Data Structures' }).click()
  await page.clock.runFor(650)
  await expect(stage).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Bubble Sort', exact: true })).toBeVisible()
})

test('sorting comparison uses the same input and checks observed counts', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(missingConfigUrl + lab + '/bubble-sort')
  await page.getByLabel('Values (comma-separated)').fill('9, 4, -3')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  const comparison = page.getByRole('region', { name: 'Compare sorting algorithms' })
  await comparison.getByRole('combobox', { name: 'Compare with' }).selectOption('selection-sort')
  await comparison.getByRole('button', { name: 'Compare current input' }).click()
  await expect(comparison.getByText('Starting values 9, 4, -3.')).toBeVisible()
  await comparison.getByRole('button', { name: 'End', exact: true }).click()
  await expect(comparison.getByText('Sorted array: -3, 4, 9.')).toHaveCount(2)
  await comparison.getByRole('button', { name: 'Load sorted-input practice' }).click()
  await comparison
    .getByRole('combobox', { name: /made fewer key comparisons/ })
    .selectOption('left')
  await expect(comparison.getByRole('button', { name: 'Check practice answer' })).toBeDisabled()
  await comparison.getByRole('button', { name: 'End', exact: true }).click()
  await comparison.getByRole('button', { name: 'Check practice answer' }).click()
  await expect(
    comparison.getByText('Correct. Bubble Sort made 3 comparisons. Selection Sort made 6.'),
  ).toBeVisible()
  await expect(page.getByText('Completed for this profile.')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('graph lessons trace stable traversal and a zero-weight path across layouts', async ({
  page,
}) => {
  for (const [id, order] of [
    ['breadth-first-search', 'A → B → C → E → D'],
    ['depth-first-search', 'A → B → D → E → C'],
  ]) {
    await page.goto(missingConfigUrl + lab + '/' + id)
    await page.getByRole('button', { name: 'Load challenge' }).click()
    await page.getByRole('button', { name: 'End', exact: true }).click()
    await expect(page.getByText('Visit order: ' + order + '.').first()).toBeVisible()
  }
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(missingConfigUrl + lab + '/dijkstra-shortest-path')
  const edges = page.getByRole('textbox', { name: 'Edges', exact: true })
  await edges.fill('A B -1')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await expect(page.getByRole('alert')).toContainText('0 to 999')
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  const path = page.getByText('Shortest path A → C → B → D. Distance 3.').first()
  await expect(path).toBeVisible()
  await page.getByRole('button', { name: 'Use grid layout' }).click()
  await expect(path).toBeVisible()
  await page.getByLabel(/shortest weighted distance/).fill('3')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await page
    .getByRole('combobox', { name: 'Graph preset' })
    .selectOption({ label: 'Disconnected vertices' })
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await expect(page.getByText('E is unreachable from A.').first()).toBeVisible()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
})

test('tree deletion and heap construction show a real connected result', async ({ page }) => {
  await page.goto(missingConfigUrl + lab + '/binary-search-tree')
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByRole('combobox', { name: 'Operation', exact: true }).selectOption('remove')
  await page.getByLabel('Value', { exact: true }).fill('8')
  await page.getByRole('button', { name: 'Run operation' }).click()
  await expect(page.getByText('Deleted key 8.', { exact: true }).first()).toBeVisible()
  await page.getByText('Tree relationships', { exact: true }).first().click()
  await expect(page.getByText(/value 10, root/)).toBeVisible()
  await page.getByLabel(/Which key becomes the new root/).fill('10')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()

  await page.goto(missingConfigUrl + lab + '/binary-min-heap')
  await page.getByLabel('Values (comma-separated)').fill('9, 8, -1, 6')
  await page.getByRole('button', { name: 'Apply starting values' }).click()
  await expect(
    page.getByText('Built a min heap with 4 items.', { exact: true }).first(),
  ).toBeVisible()
  await page.getByRole('combobox', { name: 'Operation', exact: true }).selectOption('extract')
  await page.getByRole('button', { name: 'Run operation' }).click()
  await expect(page.getByText('Extracted minimum -1.', { exact: true }).first()).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Heap array' }).first().getByRole('listitem').first(),
  ).toContainText('6')
})

test('linear structure operations show ring wraparound and preserve a working device state', async ({
  page,
}) => {
  await page.goto(missingConfigUrl + lab + '/circular-queue')
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByLabel('Operation').selectOption('push')
  await page.getByLabel('Value', { exact: true }).fill('30')
  await page.getByRole('button', { name: 'Run operation' }).click()
  await expect(page.getByText('Enqueued 30 at index 1.', { exact: true }).first()).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Physical queue slots' }).getByRole('listitem').nth(1),
  ).toContainText('30')
  await page.getByText('Inspect operation steps').click()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await expect(page.getByText('Step 3 of 3')).toBeVisible()
  await page.getByLabel(/physical slot/).fill('1')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('FIFO order 10 → 20 → 30.')).toBeVisible()
})

test('expanded sorts show merge buffers, a partition pivot and a shrinking heap', async ({
  page,
}) => {
  for (const [id, evidence] of [
    ['merge-sort', 'Left buffer remaining'],
    ['quick-sort', 'Pivot 4 (item #5).'],
    ['heap-sort', 'Active max-heap tree'],
  ] as const) {
    await page.goto(missingConfigUrl + lab + '/' + id)
    await page.getByRole('button', { name: 'Generate trace' }).click()
    const next = page.getByRole('button', { name: 'Next step' })
    for (let i = 0; i < 9 && !(await page.getByText(evidence, { exact: true }).isVisible()); i++) {
      await next.click()
    }
    await expect(page.getByText(evidence, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'End', exact: true }).click()
    await expect(page.getByText('Sorted array: -2, 1, 4, 5, 8.').first()).toBeVisible()
  }
})

test('account saves are explicit and queued learning sync recovers after reconnect', async ({
  page,
}) => {
  let failProgress = true
  const calls = await mockApi(page, { progressError: () => failProgress })
  const progressWrites = () =>
    calls.filter((call) => call.path.endsWith('/experiment_progress') && call.payload.user_id)
  const saves = () =>
    calls.filter((call) => call.path.endsWith('/saved_experiments') && call.payload.configuration)

  await page.goto(lab + '/bubble-sort')
  await page.getByLabel('Values (comma-separated)').fill('17, -1')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await expect(page.getByText('Sign in to save a separate account copy.')).toBeVisible()
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/bubble-sort')
  const field = page.getByLabel('Values (comma-separated)')
  await expect(field).toHaveValue('5, -2, 8, 1, 4')
  expect(progressWrites()).toHaveLength(0)
  await field.fill('10, -9, 10')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await expect(page.getByText(/Progress is queued/)).toBeVisible()
  await expect.poll(() => progressWrites().length).toBeGreaterThan(0)
  expect(saves()).toHaveLength(0)
  expect(progressWrites()[0]?.payload).not.toHaveProperty('configuration')

  await page.context().setOffline(true)
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await page.getByLabel(/final zero-based index/).fill('2')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  failProgress = false
  await page.context().setOffline(false)
  await expect
    .poll(() => progressWrites().some((call) => call.payload.completed_at !== null))
    .toBe(true)

  await page.getByRole('button', { name: 'Save to account', exact: true }).click()
  const confirmation = page.getByRole('dialog', { name: /Upload this configuration/ })
  await expect(confirmation).toBeVisible()
  expect(saves()).toHaveLength(0)
  await confirmation.getByRole('button', { name: 'Save to account' }).click()
  await expect(page.getByText(/Configuration saved to your account/)).toBeVisible()
  expect(saves()).toHaveLength(1)
  expect(saves()[0]?.payload).toMatchObject({
    user_id: user.id,
    configuration: { values: [4, -1, 4, 2], target: 0 },
    configuration_version: 1,
  })
  expect(saves()[0]?.payload).not.toHaveProperty('trace')

  await field.fill('20, 5')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible()
  await expect(
    page.getByText('Completed', { exact: false }).filter({ hasText: '· Completed' }),
  ).toBeVisible()
  await page.goto('/saved-experiments')
  await page.getByRole('link', { name: 'Open configuration' }).click()
  await expect(field).toHaveValue('4, -1, 4, 2')

  await page.goto('/profile')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto(lab + '/bubble-sort')
  await expect(field).toHaveValue('17, -1')
  await page.goto('/login')
  await signIn(page, password, anotherUser.email)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/bubble-sort')
  await expect(field).toHaveValue('5, -2, 8, 1, 4')
  await expect(page.getByText('Completed for this profile.')).toHaveCount(0)
})

test('guest sort is keyboard operable, seeks accurately, and restores a local draft', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(missingConfigUrl + lab)
  await page.getByRole('link', { name: 'Bubble Sort', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Bubble Sort', exact: true })).toBeVisible()
  await page.getByLabel('Values (comma-separated)').fill('3, -1, 3')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await page.getByRole('button', { name: 'End', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Sorted array: -1, 3, 3.').first()).toBeVisible()
  await page.getByRole('button', { name: 'Beginning' }).click()
  await expect(page.getByText('Step 0 of', { exact: false })).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Current array' }).getByRole('listitem').first(),
  ).toContainText('3')
  await page.getByRole('slider', { name: 'Timeline' }).focus()
  await page.keyboard.press('End')
  await expect(page.getByText('Sorted array: -1, 3, 3.').first()).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Values (comma-separated)')).toHaveValue('3, -1, 3')
  expect(errors).toEqual([])
})

test('binary search rejects unsorted input and requires an observed challenge answer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(missingConfigUrl + lab + '/binary-search')
  await page.getByLabel('Values (comma-separated)').fill('2, -1')
  await page.getByRole('button', { name: 'Generate trace' }).click()
  await expect(page.getByRole('alert')).toContainText('sorted in ascending order')
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await expect(page.getByRole('button', { name: 'Check answer' })).toBeDisabled()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await expect(page.getByText('Found 1 at index 1 (first occurrence).').first()).toBeVisible()
  await expect(page.getByText('Completed for this profile.')).toHaveCount(0)
  const answer = page.getByLabel('Which zero-based index is the first occurrence of 1?')
  await answer.fill('2')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('alert')).toContainText('Try again')
  await answer.fill('1')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
