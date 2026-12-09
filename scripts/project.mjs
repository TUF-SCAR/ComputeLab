import { readFile } from 'node:fs/promises'

export class SafeError extends Error {}

export async function projectConfiguration() {
  let databaseUrl
  let publicUrl
  try {
    databaseUrl = new URL(process.env.DATABASE_URL ?? '')
    publicUrl = new URL(process.env.VITE_SUPABASE_URL ?? '')
  } catch {
    throw new SafeError('A required database or public project URL is missing or malformed.')
  }
  const ref = /^([a-z0-9]+)\.supabase\.co$/.exec(publicUrl.hostname)?.[1]
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
  if (
    !ref ||
    publicUrl.protocol !== 'https:' ||
    publicUrl.href !== publicUrl.origin + '/' ||
    publicUrl.port ||
    !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
  ) {
    throw new SafeError(
      'The browser URL and publishable key must describe a hosted Supabase project.',
    )
  }

  const user = decodeURIComponent(databaseUrl.username)
  const password = decodeURIComponent(databaseUrl.password)
  const pool =
    /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(databaseUrl.hostname) && user === `postgres.${ref}`
  const direct = databaseUrl.hostname === `db.${ref}.supabase.co` && user === 'postgres'
  if (
    !['postgresql:', 'postgres:'].includes(databaseUrl.protocol) ||
    !password ||
    !(pool || direct) ||
    (databaseUrl.port && databaseUrl.port !== '5432') ||
    databaseUrl.pathname !== '/postgres' ||
    databaseUrl.hash
  ) {
    throw new SafeError(
      'Use the matching Supabase project’s direct or session pooler Postgres URL on port 5432.',
    )
  }
  if (process.env.DATABASE_PASSWORD && process.env.DATABASE_PASSWORD !== password) {
    throw new SafeError(
      'DATABASE_URL does not contain the same password as DATABASE_PASSWORD after URL decoding.',
    )
  }

  const caPath = process.env.SUPABASE_DB_CA_FILE ?? databaseUrl.searchParams.get('sslrootcert')
  const ssl = {
    rejectUnauthorized: true,
    ...(caPath ? { ca: await readFile(caPath, 'utf8') } : {}),
  }
  return {
    url: publicUrl.origin,
    key,
    mode: pool ? 'session pooler' : 'direct',
    pg: {
      host: databaseUrl.hostname,
      port: 5432,
      database: 'postgres',
      user,
      password,
      ssl,
      connectionTimeoutMillis: 9000,
      statement_timeout: 25000,
    },
  }
}

export async function checkAuth(config) {
  const response = await fetch(config.url + '/auth/v1/settings', {
    headers: { apikey: config.key },
    signal: AbortSignal.timeout(9000),
    redirect: 'error',
  })
  if (!response.ok)
    throw new SafeError(
      `The public key did not pass the Supabase Auth settings check (HTTP ${response.status}).`,
    )
  const settings = await response.json()
  if (typeof settings.external?.email !== 'boolean')
    throw new SafeError('The Auth endpoint returned an unexpected response.')
  console.log(
    `Public key accepted by matching Auth endpoint. Email provider: ${settings.external.email ? 'enabled' : 'disabled'}.`,
  )
  if (typeof settings.mailer_autoconfirm === 'boolean') {
    console.log(
      `Email confirmation: ${settings.mailer_autoconfirm ? 'disabled in Supabase' : 'required'}.`,
    )
  }
}

export function reportError(error) {
  if (error instanceof SafeError) console.error(error.message)
  else {
    const code = error?.code ?? error?.cause?.code ?? error?.name
    console.error(
      `Operation failed (${typeof code === 'string' && /^[A-Za-z0-9_]+$/.test(code) ? code : 'unknown error'}). No connection details printed.`,
    )
  }
  process.exitCode = 1
}
