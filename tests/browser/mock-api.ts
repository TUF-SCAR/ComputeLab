import type { Page } from '@playwright/test'

const api = 'https://computelab-test.supabase.co/**'
export const user = {
  id: 'b9a73cf3-2844-4df7-8b0d-561606cc16fd',
  email: 'student@example.invalid',
  aud: 'authenticated',
  role: 'authenticated',
  user_metadata: {},
  app_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
}
export const password = 'test-value-123456'
export const anotherUser = {
  ...user,
  id: 'b9a73cf3-2844-4df7-8b0d-561606cc16fe',
  email: 'second@example.invalid',
}

function token(userAccount = user) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const encoded = Buffer.from(
    JSON.stringify({ exp, sub: userAccount.id, role: 'authenticated' }),
  ).toString('base64url')
  return {
    access_token: 'eyJhbGciOiJIUzI1NiJ9.' + encoded + '.dGVzdA',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: exp,
    token_type: 'bearer',
    user: userAccount,
  }
}

export async function mockApi(
  page: Page,
  {
    dashboardError = false,
    progressError = () => false,
    completedExperiment,
  }: {
    dashboardError?: boolean
    progressError?: () => boolean
    completedExperiment?: string
  } = {},
) {
  let profile = 'Student'
  let theme = 'system'
  const calls: { path: string; payload: Record<string, unknown>; query: URLSearchParams }[] = []
  const rows = new Map<string, Map<string, Record<string, unknown>>>()
  if (completedExperiment) {
    const started = '2026-12-01T00:00:00Z'
    const finished = '2026-12-01T00:02:00Z'
    rows.set(
      'experiment_progress',
      new Map([
        [
          user.id + '/' + completedExperiment,
          {
            user_id: user.id,
            lab_id: 'algorithms',
            experiment_id: completedExperiment,
            started_at: started,
            last_accessed_at: finished,
            completed_at: finished,
            created_at: started,
            updated_at: finished,
          },
        ],
      ]),
    )
  }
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
      return json(token(payload.email === anotherUser.email ? anotherUser : user))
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
      const table = path.split('/').at(-1) ?? ''
      const tableRows = rows.get(table) ?? new Map()
      if (method === 'POST') {
        if (table === 'experiment_progress' && progressError())
          return json({ message: 'Temporary failure' }, 400)
        const rowKey = String(payload.id ?? `${payload.user_id}/${payload.experiment_id}`)
        const old = tableRows.get(rowKey)
        if (table === 'experiment_progress' && old?.completed_at && !payload.completed_at) {
          payload.completed_at = old.completed_at
        }
        tableRows.set(rowKey, {
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
          ...payload,
        })
        rows.set(table, tableRows)
        return route.fulfill({ status: 201, headers })
      }
      const selected = [...tableRows.values()].filter((row) =>
        ['user_id', 'id', 'lab_id', 'experiment_id'].every((key) => {
          const filter = url.searchParams.get(key)
          return !filter || filter === `eq.${row[key]}`
        }),
      )
      if (method === 'DELETE') {
        for (const row of selected) tableRows.delete(String(row.id))
        return route.fulfill({ status: 204, headers })
      }
      if (method === 'HEAD')
        return route.fulfill({
          status: 200,
          headers: { ...headers, 'content-range': `*/${selected.length}` },
        })
      return json(selected)
    }
    return json({ code: 'unexpected_mock_request' }, 404)
  })
  return calls
}

export async function signIn(page: Page, value = password, email = user.email) {
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(value)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}
