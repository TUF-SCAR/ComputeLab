import { expect, test } from '@playwright/test'
import { missingConfigUrl } from '../../playwright.config'
import { circuitExperiments } from '../../src/labs/circuits/catalog'
import { anotherUser, mockApi, password, signIn, user } from './mock-api'

const lab = '/laboratories/digital-circuits'

test('a student builds and verifies the half adder using the textual pins', async ({ page }) => {
  await page.goto(missingConfigUrl + lab + '/half-adder')
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByRole('button', { name: 'Add XOR', exact: true }).click()
  await page.getByRole('button', { name: 'Add AND', exact: true }).click()
  const selection = page.getByLabel('Inspect component')
  const inspector = page.getByRole('region', { name: 'Selected component' })
  for (const [source, sourceName, target, targetPin] of [
    ['A (Switch)', 'A out', 'XOR 1 (XOR)', 'XOR 1 a'],
    ['B (Switch)', 'B out', 'XOR 1 (XOR)', 'XOR 1 b'],
    ['A (Switch)', 'A out', 'AND 1 (AND)', 'AND 1 a'],
    ['B (Switch)', 'B out', 'AND 1 (AND)', 'AND 1 b'],
    ['XOR 1 (XOR)', 'XOR 1 out', 'Sum (Output pin)', 'Sum in'],
    ['AND 1 (AND)', 'AND 1 out', 'Carry (Output pin)', 'Carry in'],
  ]) {
    await selection.selectOption({ label: source ?? '' })
    await inspector
      .getByRole('button', { name: new RegExp('^' + sourceName + ' output') })
      .press('Enter')
    await selection.selectOption({ label: target ?? '' })
    await inspector
      .getByRole('button', { name: new RegExp('^' + targetPin + ' input') })
      .press('Enter')
  }
  await page.getByRole('button', { name: 'Verify construction' }).click()
  await expect(page.getByText(/4 of 4 rows match/)).toBeVisible()
  const answer = page.getByRole('textbox', { name: 'What is Carry when A = 1, B = 1?' })
  await answer.fill('0')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText(/Try again.*binary 10/)).toBeVisible()
  await answer.fill('1')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
})

test('gate challenge requires the actual construction before accepting a checkpoint', async ({
  page,
}) => {
  await page.goto(missingConfigUrl + lab + '/and-gate')
  const verify = page.getByRole('button', { name: 'Verify construction' })
  await page.getByRole('button', { name: 'Load worked circuit' }).click()
  await expect(verify).toBeDisabled()
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await verify.click()
  await expect(page.getByText('0 of 4 rows match.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check answer', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Add AND', exact: true }).click()
  const board = page.getByRole('region', { name: 'Scrollable circuit diagram' })
  for (const [from, to] of [
    ['A out output', 'AND 1 a input'],
    ['B out output', 'AND 1 b input'],
    ['AND 1 out output', 'Y in input'],
  ]) {
    await board.getByRole('button', { name: 'Board pin ' + from, exact: true }).click()
    await board.getByRole('button', { name: 'Board pin ' + to, exact: true }).click()
  }
  await verify.click()
  await expect(page.getByText(/4 of 4 rows match/)).toBeVisible()
  await expect(page.getByText('Completed for this profile.')).toHaveCount(0)
  await page.getByRole('textbox', { name: 'What is Y when A = 1, B = 1?' }).fill('1')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await page.getByRole('tab', { name: 'Practice' }).click()
  await expect(page.getByRole('tabpanel', { name: 'Practice' }).getByRole('combobox')).toHaveCount(
    3,
  )
})

test('sandbox wires real pins by pointer and keyboard, supports undo and restores a guest draft', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(missingConfigUrl + lab + '/sandbox')
  await page.getByRole('button', { name: 'Add Switch', exact: true }).click()
  await page.getByRole('button', { name: 'Add NOT', exact: true }).click()
  await page.getByRole('button', { name: 'Add LED', exact: true }).click()
  const board = page.getByRole('region', { name: 'Scrollable circuit diagram' })
  await page.getByRole('button', { name: 'Fit board' }).click()
  await board.getByRole('button', { name: 'Board pin A out output' }).click()
  await board.getByRole('button', { name: 'Board pin NOT 1 out output' }).click()
  await expect(page.getByRole('alert').first()).toContainText(
    'Connect an output pin to an input pin.',
  )
  await board.getByRole('button', { name: 'Board pin NOT 1 in input' }).click()
  await board.getByRole('button', { name: 'Board pin NOT 1 out output' }).press('Enter')
  await board.getByRole('button', { name: 'Board pin LED 1 in input' }).press('Enter')
  await expect(page.getByText('On (1)', { exact: true }).last()).toBeVisible()
  const toggleStarted = performance.now()
  await page.getByRole('button', { name: 'Toggle A (0)', exact: true }).click()
  await expect(page.getByText('Off (0)', { exact: true }).last()).toBeVisible()
  console.log(
    `Circuit switch click to updated LED: ${(performance.now() - toggleStarted).toFixed(0)} ms.`,
  )
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByText('On (1)', { exact: true }).last()).toBeVisible()
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(page.getByText('Off (0)', { exact: true }).last()).toBeVisible()
  await page.getByRole('tab', { name: 'Truth table' }).click()
  await page.getByRole('button', { name: 'Generate truth table' }).click()
  const table = page.getByRole('table', { name: '2 combinations' })
  await expect(table.getByRole('row', { name: '1 0 Current' })).toBeVisible()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
  await page.reload()
  await expect(page.getByText('Off (0)', { exact: true }).last()).toBeVisible()
  await page.getByLabel('Inspect component').selectOption({ label: 'NOT 1 (NOT)' })
  await page.getByRole('button', { name: 'Delete selected item' }).click()
  await expect(page.getByText('No wires yet.')).toBeVisible()
  await expect(page.getByText('Unknown (X)', { exact: true }).last()).toBeVisible()
})

test('large truth tables fit the mobile workspace and are disposed on navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto(missingConfigUrl + lab)
  await page.getByRole('link', { name: 'Four-bit ripple-carry adder' }).click()
  await page.getByRole('tab', { name: 'Truth table' }).click()
  const started = performance.now()
  await page.getByRole('button', { name: 'Generate truth table' }).click()
  const table = page.getByRole('table', { name: '256 combinations' })
  await expect(table.getByRole('row')).toHaveCount(257)
  console.log(
    `Circuit generate to 256 rendered truth rows: ${(performance.now() - started).toFixed(0)} ms.`,
  )
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByRole('link', { name: '← Digital Circuits' }).click()
  await page.getByRole('link', { name: 'Four-bit ripple-carry adder' }).click()
  await page.getByRole('tab', { name: 'Truth table' }).click()
  await expect(table).toHaveCount(0)
})

test('circuit saves are explicit and namespaced, and only scored lessons update the dashboard', async ({
  page,
}) => {
  let fails = true
  const calls = await mockApi(page, { progressError: () => fails })
  const writes = () =>
    calls.filter((call) => call.path.endsWith('/experiment_progress') && call.payload.user_id)
  const saves = () =>
    calls.filter((call) => call.path.endsWith('/saved_experiments') && call.payload.configuration)

  await page.goto(lab + '/sandbox')
  await page.getByRole('button', { name: 'Add Logic 1' }).click()
  await expect(page.getByText('1 of 40 components · 0 of 80 wires')).toBeVisible()
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/sandbox')
  await expect(page.getByText('0 of 40 components · 0 of 80 wires')).toBeVisible()
  await page.getByRole('button', { name: 'Add Switch' }).click()
  await page.getByRole('button', { name: 'Add Output pin' }).click()
  const board = page.getByRole('region', { name: 'Scrollable circuit diagram' })
  await board.getByRole('button', { name: 'Board pin A out output' }).click()
  await board.getByRole('button', { name: 'Board pin Output pin 1 in input' }).click()
  await page.getByRole('button', { name: 'Toggle A (0)', exact: true }).click()
  expect(writes()).toHaveLength(0)
  expect(saves()).toHaveLength(0)
  await page.getByRole('button', { name: 'Save to account', exact: true }).click()
  const confirmation = page.getByRole('dialog', { name: /Upload this configuration/ })
  await expect(confirmation).toContainText('topology, component labels and settings, and layout')
  expect(saves()).toHaveLength(0)
  await confirmation.getByRole('button', { name: 'Save to account', exact: true }).click()
  await expect(page.getByText(/Configuration saved to your account/)).toBeVisible()
  expect(saves()).toHaveLength(1)
  expect(saves()[0]?.payload).toMatchObject({
    user_id: user.id,
    lab_id: 'digital-circuits',
    experiment_id: 'sandbox',
    configuration_version: 1,
    configuration: {
      version: 1,
      components: [{ type: 'switch', value: 1 }, { type: 'output' }],
      wires: [{ from: { pin: 'out' }, to: { pin: 'in' } }],
    },
  })
  expect(saves()[0]?.payload.configuration).not.toHaveProperty('rows')
  await page.goto('/saved-experiments')
  await page.getByRole('link', { name: 'Open configuration' }).click()
  await expect(page.getByText('2 of 40 components · 1 of 80 wires')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Toggle A (1)' })).toBeVisible()

  await page.goto(lab + '/not-gate')
  await expect(page.getByRole('button', { name: 'Load challenge' })).toBeVisible()
  expect(writes()).toHaveLength(0)
  await page.getByRole('button', { name: 'Load challenge' }).click()
  await page.getByRole('button', { name: 'Add NOT', exact: true }).click()
  for (const [start, end] of [
    ['A out output', 'NOT 1 in input'],
    ['NOT 1 out output', 'Y in input'],
  ]) {
    await board.getByRole('button', { name: 'Board pin ' + start, exact: true }).click()
    await board.getByRole('button', { name: 'Board pin ' + end, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Verify construction' }).click()
  await expect.poll(() => writes().length).toBeGreaterThan(0)
  await page.context().setOffline(true)
  await page.getByRole('textbox', { name: 'What is Y when A = 0?' }).fill('1')
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
  await expect(page.getByText('Completed for this profile.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retry progress sync' })).toBeVisible()
  fails = false
  await page.context().setOffline(false)
  await expect
    .poll(() =>
      writes().some(
        (call) => call.payload.completed_at && call.payload.experiment_id === 'not-gate',
      ),
    )
    .toBe(true)
  await expect(page.getByRole('button', { name: 'Retry progress sync' })).toHaveCount(0)
  expect(
    writes().some((call) => call.payload.completed_at && call.payload.experiment_id === 'not-gate'),
  ).toBe(true)
  expect(writes().every((call) => !('configuration' in call.payload))).toBe(true)
  await page.goto('/dashboard')
  const scored = circuitExperiments.filter((experiment) => experiment.scored !== false).length
  await expect(page.getByText(new RegExp('1 / ' + scored + ' ·'))).toBeVisible()

  await page.goto('/profile')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto(lab + '/sandbox')
  await expect(page.getByText('1 of 40 components · 0 of 80 wires')).toBeVisible()
  await expect(board.getByRole('button', { name: /Inspect Logic 1 1/ })).toBeVisible()
  await page.goto('/login')
  await signIn(page, password, anotherUser.email)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await page.goto(lab + '/sandbox')
  await expect(page.getByText('0 of 40 components · 0 of 80 wires')).toBeVisible()
})
