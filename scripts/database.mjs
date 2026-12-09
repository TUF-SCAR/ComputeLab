import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'
import { checkAuth, projectConfiguration, reportError, SafeError } from './project.mjs'
import { verifyPermissions } from './verify-permissions.mjs'

const tables = [
  'profiles',
  'user_preferences',
  'experiment_progress',
  'learning_sessions',
  'saved_experiments',
  'quiz_attempts',
]
const migrationDirectory = new URL('../supabase/migrations/', import.meta.url)

async function inspect(client, mode) {
  const {
    rows: [database],
  } = await client.query(`
    select current_database() as name, current_setting('server_version_num') as version,
      to_regclass('auth.users') is not null as auth_users,
      (select count(*)::int from pg_roles where rolname in ('authenticated', 'anon', 'service_role')) as api_roles
  `)
  if (database.name !== 'postgres' || !database.auth_users || database.api_roles !== 3) {
    throw new SafeError(
      'Connected database does not have the expected Supabase Auth schema and roles.',
    )
  }
  const { rows } = await client.query(
    `
    select c.relname as name, (c.relname = any($1)) as foundation, c.relrowsecurity as rls
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p') order by c.relname
  `,
    [tables],
  )
  const existing = rows.filter((row) => row.foundation)
  const {
    rows: [ledger],
  } = await client.query(
    "select to_regclass('computelab_migrations.history') is not null as tracked",
  )
  console.log(
    `Verified Postgres ${Math.floor(Number(database.version) / 10000)} via ${mode} with certificate validation.`,
  )
  console.log(
    `Inventory: ${existing.length} ComputeLab tables, ${rows.length - existing.length} other public tables, migration ledger ${ledger.tracked ? 'present' : 'absent'}.`,
  )
  for (const table of existing)
    console.log(`  ${table.name}: RLS ${table.rls ? 'enabled' : 'disabled'}`)
  return { existing, tracked: ledger.tracked }
}

async function migrate(client) {
  const entries = (await readdir(migrationDirectory))
    .filter((file) => /^\d{14}_[a-z0-9_]+\.sql$/.test(file))
    .sort()
  if (!entries.length) throw new SafeError('No migration files found.')
  await client.query('begin')
  try {
    await client.query("set local lock_timeout = '8s'")
    await client.query("select pg_advisory_xact_lock(hashtextextended('computelab-migrations', 0))")
    const catalog = await inspect(client, 'migration connection')
    if (!catalog.tracked && catalog.existing.length)
      throw new SafeError(
        'A ComputeLab table already exists without a migration ledger. Review manually before applying.',
      )
    if (!catalog.tracked) {
      await client.query(`
        create schema computelab_migrations;
        revoke all on schema computelab_migrations from public, anon, authenticated, service_role;
        create table computelab_migrations.history (
          filename text primary key, sha256 text not null, applied_at timestamptz not null default now()
        );
        revoke all on computelab_migrations.history from public, anon, authenticated, service_role;
      `)
    }
    const { rows } = await client.query(
      'select filename, sha256 from computelab_migrations.history',
    )
    const history = new Map(rows.map((entry) => [entry.filename, entry.sha256]))
    if (rows.some((entry) => !entries.includes(entry.filename)))
      throw new SafeError('This checkout is missing an applied migration.')
    const applied = []
    for (const entry of entries) {
      const sql = await readFile(new URL(entry, migrationDirectory), 'utf8')
      const checksum = createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex')
      if (history.has(entry)) {
        if (history.get(entry) !== checksum)
          throw new SafeError(`The applied migration ${entry} has changed.`)
        continue
      }
      if (rows.some((item) => item.filename > entry))
        throw new SafeError('New migrations must sort after already applied migrations.')
      await client.query(sql)
      await client.query(
        'insert into computelab_migrations.history (filename, sha256) values ($1, $2)',
        [entry, checksum],
      )
      applied.push(entry)
    }
    await client.query('commit')
    console.log(
      applied.length ? `Applied: ${applied.join(', ')}` : 'All migrations are already applied.',
    )
  } catch (error) {
    await client.query('rollback')
    throw error
  }
}

async function verifyApi(config) {
  for (const table of tables) {
    const response = await fetch(`${config.url}/rest/v1/${table}?select=user_id&limit=0`, {
      headers: { apikey: config.key },
      signal: AbortSignal.timeout(9000),
      redirect: 'error',
    })
    const error = await response.json()
    if (![401, 403].includes(response.status) || error.code !== '42501') {
      throw new SafeError(
        `Data API did not return the expected anonymous permission denial for ${table} (HTTP ${response.status}).`,
      )
    }
  }
  console.log('Live Data API denies anonymous reads on all six tables.')
}

async function run() {
  const command = process.argv[2]
  if (!['inspect', 'migrate', 'verify'].includes(command))
    throw new SafeError('Choose inspect, migrate, or verify.')
  const config = await projectConfiguration()
  await checkAuth(config)
  const client = new pg.Client(config.pg)
  try {
    await client.connect()
    const catalog = await inspect(client, config.mode)
    if (command === 'migrate') await migrate(client)
    if (command === 'verify') {
      if (
        !catalog.tracked ||
        catalog.existing.length !== tables.length ||
        catalog.existing.some((table) => !table.rls)
      ) {
        throw new SafeError('Foundation migrations and RLS must be present before verification.')
      }
      await verifyPermissions(client, tables)
      await verifyApi(config)
    }
  } finally {
    await client.end()
  }
}

run().catch(reportError)
