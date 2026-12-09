import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { missingConfigUrl } from '../../playwright.config'

const api = 'https://computelab-test.supabase.co/**'
const user = {
  id: 'b9a73cf3-2844-4df7-8b0d-561606cc16fd',
  email: 'student@example.invalid',
  aud: 'authenticated',
  role: 'authenticated',
  user_metadata: {},
  app_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
}
const password = 'test-value-123456'
const resetPassword = 'new-test-value-123456'

function token() {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const encoded = Buffer.from(
    JSON.stringify({ exp, sub: user.id, role: 'authenticated' }),
  ).toString('base64url')
  return {
    access_token: 'eyJhbGciOiJIUzI1NiJ9.' + encoded + '.dGVzdA',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: exp,
    token_type: 'bearer',
    user,
  }
}

async function mockApi(page: Page, { dashboardError = false } = {}) {
  let profile = 'Student'
  let theme = 'system'
  const calls: { path: string; payload: Record<string, unknown>; query: URLSearchParams }[] = []
  await page.route(api, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const method = request.method()
    const payload = request.postData() ? (request.postDataJSON() as Record<string, unknown>) : {}
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, HEAD, POST, PATCH, PUT, DELETE, OPTIONS',
      'access-control-allow-headers': '*',
      'access-control-expose-headers': 'content-range, x-supabase-api-version',
      'x-supabase-api-version': '2024-01-01',
    }
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    calls.push({ path, payload, query: url.searchParams })
    if (path.endsWith('/token')) {
      if (url.searchParams.get('grant_type') === 'password' && payload.password !== password)
        return json({ code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
      return json(token())
    }
    if (path.endsWith('/signup')) return json(user)
    if (path.endsWith('/recover')) return json({})
    if (path.endsWith('/logout')) return route.fulfill({ status: 204, headers })
    if (path.endsWith('/user')) return json({ ...user, updated_at: '2026-12-01T00:00:00Z' })
    if (path.endsWith('/profiles')) {
      if (method === 'POST') {
        profile = String(payload.display_name)
        return route.fulfill({ status: 201, headers })
      }
      return json([{ display_name: profile }])
    }
    if (path.endsWith('/user_preferences')) {
      if (method === 'POST') {
        theme = String(payload.theme)
        return route.fulfill({ status: 201, headers })
      }
      return json([{ theme }])
    }
    if (path.startsWith('/rest/v1/')) {
      if (dashboardError) {
        await new Promise((resolve) => setTimeout(resolve, 400))
        return json({ code: 'test_unavailable', message: 'Unavailable' }, 503)
      }
      if (method === 'HEAD')
        return route.fulfill({ status: 200, headers: { ...headers, 'content-range': '*/0' } })
      return json([])
    }
    return json({ code: 'unexpected_mock_request' }, 404)
  })
  return calls
}

async function signIn(page: Page, value = password) {
  await page.getByLabel('Email address').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(value)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

test('public pages and deep-link refresh have no browser errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await mockApi(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Explore computer engineering/ })).toBeVisible()
  await page.getByRole('link', { name: 'Browse laboratories' }).click()
  await expect(page.getByText('In development', { exact: true })).toHaveCount(4)
  for (const name of [
    'Algorithms and Data Structures',
    'Programming',
    'Databases',
    'Digital Circuits',
  ]) {
    await page.getByRole('link', { name: new RegExp(name) }).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('This laboratory is in development')).toBeVisible()
    await page.getByRole('tab', { name: 'Overview' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tabpanel')).toContainText('No experiments are available yet.')
    await page.getByRole('link', { name: 'All laboratories' }).click()
  }
  await page.getByRole('link', { name: 'About', exact: true }).click()
  await expect(page.getByText('V. Mohith')).toBeVisible()
  await page.goto('/unknown')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  expect(errors).toEqual([])
})

test('mobile navigation, system theme and a saved light preference work at 390px', async ({
  page,
}) => {
  await mockApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const menu = page.getByRole('button', { name: 'Open navigation' })
  await menu.click()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('light')
  await page.getByRole('button', { name: 'Save theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
})

test('guest protection, invalid credentials, dashboard, profile, password update and logout', async ({
  page,
}) => {
  const calls = await mockApi(page)
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/)
  await signIn(page, 'invalid-password')
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Learning dashboard' })).toBeVisible()
  await expect(page.getByText('No recorded activity')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No recorded activity')).toBeVisible()
  await page.getByRole('link', { name: 'View saved experiments' }).click()
  await expect(page.getByText('No saved experiments yet')).toBeVisible()
  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  await page.getByLabel('Display name').fill('Updated student')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('status')).toContainText('Profile saved')
  await page.reload()
  await expect(page.getByLabel('Display name')).toHaveValue('Updated student')
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Current password', { exact: true }).fill(password)
  await page.getByLabel('New password', { exact: true }).fill(resetPassword)
  await page.getByLabel('Confirm new password').fill(resetPassword)
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByRole('status')).toContainText('Your password was updated')
  expect(
    calls.some((call) => call.path.endsWith('/user') && call.payload.current_password === password),
  ).toBe(true)
  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/login$/)
})

test('registration and PKCE confirmation callback', async ({ page }) => {
  const calls = await mockApi(page)
  await page.goto('/register')
  await page.getByLabel('Email address').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('status')).toContainText('confirmation link')
  expect(calls.find((call) => call.path.endsWith('/signup'))?.query.get('redirect_to')).toMatch(
    /\/auth\/confirm$/,
  )
  await page.goto('/auth/confirm?code=mock-confirmation-code')
  await expect(page.getByText('You are signed in.')).toBeVisible()
  expect(
    calls.some(
      (call) => call.query.get('grant_type') === 'pkce' && Boolean(call.payload.code_verifier),
    ),
  ).toBe(true)
})

test('a recovery request and PKCE callback allow updating the password', async ({ page }) => {
  const calls = await mockApi(page)
  await page.goto('/reset-password')
  await expect(page.getByRole('alert')).toContainText('missing or expired')
  await page.getByRole('link', { name: 'Request a new link' }).click()
  await page.getByLabel('Email address').fill(user.email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByRole('status')).toContainText('reset link')
  expect(calls.find((call) => call.path.endsWith('/recover'))?.query.get('redirect_to')).toMatch(
    /\/reset-password$/,
  )
  await page.goto('/reset-password?code=mock-recovery-code')
  await page.getByLabel('New password', { exact: true }).fill(resetPassword)
  await page.getByLabel('Confirm new password').fill(resetPassword)
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByRole('status')).toContainText('Your password was updated')
})

test('a failing Data API shows loading and retry without blocking public pages', async ({
  page,
}) => {
  await mockApi(page, { dashboardError: true })
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByText('Loading learning activity…')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Learning activity could not be loaded', {
    timeout: 15_000,
  })
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.getByRole('link', { name: 'Laboratories', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Laboratories' })).toBeVisible()
})

test('an interrupted sign-in request produces a recoverable error', async ({ page }) => {
  await mockApi(page)
  await page.route(
    'https://computelab-test.supabase.co/auth/v1/token?grant_type=password',
    (route) => route.abort('internetdisconnected'),
  )
  await page.goto('/login')
  await signIn(page)
  await expect(page.getByRole('alert')).toContainText('Could not reach the account service')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled()
})

test('missing backend configuration leaves the public site and theme available', async ({
  page,
}) => {
  await page.goto(missingConfigUrl + '/login')
  await expect(page.getByRole('alert')).toContainText('The account service is unavailable')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled()
  await page.getByRole('link', { name: 'Laboratories', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Laboratories' })).toBeVisible()
})
