import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { SafeError } from './project.mjs'

function fixtures(userId, id) {
  return {
    profiles: { user_id: userId, display_name: 'Foundation verification' },
    user_preferences: { user_id: userId, theme: 'system' },
    experiment_progress: {
      user_id: userId,
      lab_id: 'verification',
      experiment_id: id,
      started_at: '2026-01-01T10:00:00Z',
      last_accessed_at: '2026-01-01T11:00:00Z',
    },
    learning_sessions: {
      user_id: userId,
      id,
      lab_id: 'verification',
      experiment_id: 'verification',
      started_at: '2026-01-01T10:00:00Z',
      duration_seconds: 20,
    },
    saved_experiments: {
      user_id: userId,
      id,
      lab_id: 'verification',
      experiment_id: 'verification',
      title: 'Foundation verification',
    },
    quiz_attempts: {
      user_id: userId,
      id,
      lab_id: 'verification',
      quiz_id: 'verification',
      total_questions: 3,
      correct_answers: 2,
    },
  }
}

function insert(client, table, values, suffix = '') {
  const columns = Object.keys(values)
  return client.query(
    `insert into public.${table} (${columns.join(',')}) values (${columns.map((_, index) => '$' + (index + 1)).join(',')}) ${suffix}`,
    Object.values(values),
  )
}

async function expectCode(client, code, operation) {
  await client.query('savepoint expected_error')
  try {
    await operation()
    throw new SafeError(`Expected PostgreSQL error ${code}, but the operation succeeded.`)
  } catch (error) {
    if (error.code !== code) throw error
  } finally {
    await client.query('rollback to savepoint expected_error')
    await client.query('release savepoint expected_error')
  }
}

export async function verifyPermissions(client, tables) {
  const { rows: indexes } = await client.query(
    `
    select indexname from pg_indexes where schemaname = 'public' and tablename = any($1)
  `,
    [tables],
  )
  const { rows: policies } = await client.query(
    `
    select tablename, cmd from pg_policies where schemaname = 'public' and tablename = any($1)
  `,
    [tables],
  )
  const { rows: grants } = await client.query(
    `
    select c.relname as name,
      has_table_privilege('anon', c.oid, 'SELECT') as anon_read,
      has_any_column_privilege('anon', c.oid, 'INSERT,UPDATE') as anon_write,
      has_table_privilege('anon', c.oid, 'DELETE,TRUNCATE,TRIGGER,REFERENCES') as anon_extra,
      has_table_privilege('authenticated', c.oid, 'TRUNCATE,TRIGGER,REFERENCES') as authenticated_extra,
      has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES') as service_access,
      has_any_column_privilege('service_role', c.oid, 'INSERT,UPDATE') as service_write
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = any($1)
  `,
    [tables],
  )
  assert.equal(grants.length, tables.length)
  for (const table of grants) {
    assert.equal(Object.entries(table).filter(([key, value]) => key !== 'name' && value).length, 0)
  }
  for (const name of [
    'experiment_progress_recent',
    'learning_sessions_recent',
    'quiz_attempts_recent',
    'saved_experiments_recent',
  ]) {
    assert.ok(indexes.some((entry) => entry.indexname === name))
  }

  const editable = {
    profiles: 'display_name',
    user_preferences: 'theme',
    experiment_progress: 'last_accessed_at',
    saved_experiments: 'title',
  }
  for (const table of tables) {
    const commands = ['INSERT', 'SELECT']
    if (table in editable) commands.push('UPDATE')
    if (table === 'saved_experiments') commands.push('DELETE')
    assert.deepEqual(
      policies
        .filter((policy) => policy.tablename === table)
        .map((policy) => policy.cmd)
        .sort(),
      commands.sort(),
    )
  }

  const {
    rows: [customAuth],
  } = await client.query(`
    select count(*)::int as triggers from pg_trigger
    where tgrelid = 'auth.users'::regclass and not tgisinternal and tgenabled <> 'D'
  `)
  if (customAuth.triggers !== 0)
    throw new SafeError(
      'Auth has active custom user triggers. Run fixture verification on a disposable project to avoid trigger side effects.',
    )

  const alice = randomUUID()
  const bob = randomUUID()
  const charlie = randomUUID()
  const own = fixtures(alice, randomUUID())
  const foreign = fixtures(bob, randomUUID())
  const spoofed = fixtures(charlie, randomUUID())

  await client.query('begin')
  try {
    await client.query("set local lock_timeout = '5s'")
    await client.query(
      'insert into auth.users (id, email, aud, role) values ($1, $2, $7, $7), ($3, $4, $7, $7), ($5, $6, $7, $7)',
      [
        alice,
        `${alice}@example.invalid`,
        bob,
        `${bob}@example.invalid`,
        charlie,
        `${charlie}@example.invalid`,
        'authenticated',
      ],
    )
    await client.query('set local role anon')
    for (const table of tables) {
      await expectCode(client, '42501', () => client.query(`select * from public.${table}`))
      await expectCode(client, '42501', () => insert(client, table, own[table]))
      await expectCode(client, '42501', () =>
        client.query(`update public.${table} set user_id = user_id`),
      )
      await expectCode(client, '42501', () => client.query(`delete from public.${table}`))
    }
    await client.query('set local role authenticated')
    const identify = (userId) =>
      client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId])
    await identify(bob)
    for (const table of tables)
      assert.equal((await insert(client, table, foreign[table])).rowCount, 1)

    await identify(alice)
    for (const table of tables) {
      assert.equal((await insert(client, table, own[table])).rowCount, 1)
      await expectCode(client, '42501', () => insert(client, table, spoofed[table]))
      assert.equal(
        (await client.query(`select * from public.${table} where user_id = $1`, [alice])).rowCount,
        1,
      )
      assert.equal(
        (await client.query(`select * from public.${table} where user_id = $1`, [bob])).rowCount,
        0,
      )
      const column = editable[table]
      if (column) {
        assert.equal(
          (
            await client.query(
              `update public.${table} set ${column} = ${column} where user_id = $1`,
              [alice],
            )
          ).rowCount,
          1,
        )
        assert.equal(
          (
            await client.query(
              `update public.${table} set ${column} = ${column} where user_id = $1`,
              [bob],
            )
          ).rowCount,
          0,
        )
        await expectCode(client, '42501', () =>
          client.query(`update public.${table} set user_id = $2 where user_id = $1`, [
            alice,
            charlie,
          ]),
        )
        await expectCode(client, '42501', () =>
          client.query(`update public.${table} set created_at = now() where user_id = $1`, [alice]),
        )
      } else {
        for (const user of [alice, bob]) {
          await expectCode(client, '42501', () =>
            client.query(`update public.${table} set user_id = user_id where user_id = $1`, [user]),
          )
        }
      }
      for (const [user, count] of [
        [bob, 0],
        [alice, 1],
      ]) {
        const remove = () => client.query(`delete from public.${table} where user_id = $1`, [user])
        if (table === 'saved_experiments') assert.equal((await remove()).rowCount, count)
        else await expectCode(client, '42501', remove)
      }
    }

    await expectCode(client, '23505', () =>
      insert(client, 'experiment_progress', own.experiment_progress),
    )
    const completion = '2026-01-01T10:45:00.000Z'
    await client.query(
      'update public.experiment_progress set completed_at = $1 where user_id = $2',
      [completion, alice],
    )
    const conflict = `on conflict (user_id, lab_id, experiment_id) do update
      set completed_at = excluded.completed_at, last_accessed_at = excluded.last_accessed_at`
    await insert(
      client,
      'experiment_progress',
      {
        ...own.experiment_progress,
        last_accessed_at: '2026-01-01T10:10:00Z',
        completed_at: null,
      },
      conflict,
    )
    const {
      rows: [progress],
    } = await client.query('select completed_at, last_accessed_at from public.experiment_progress')
    assert.equal(progress.completed_at.toISOString(), completion)
    assert.equal(progress.last_accessed_at.toISOString(), '2026-01-01T11:00:00.000Z')
    for (const table of ['quiz_attempts', 'learning_sessions']) {
      assert.equal(
        (await insert(client, table, own[table], 'on conflict (id) do nothing')).rowCount,
        0,
      )
    }
    await expectCode(client, '23514', () =>
      client.query("update public.user_preferences set theme = 'invalid'"),
    )
    await expectCode(client, '23514', () =>
      client.query("update public.profiles set display_name = repeat('x', 61)"),
    )
    await expectCode(client, '23514', () =>
      insert(client, 'saved_experiments', { ...own.saved_experiments, configuration: '[]' }),
    )
    await expectCode(client, '23514', () =>
      insert(client, 'learning_sessions', {
        ...own.learning_sessions,
        id: randomUUID(),
        duration_seconds: 0,
      }),
    )
    await expectCode(client, '23514', () =>
      insert(client, 'quiz_attempts', {
        ...own.quiz_attempts,
        id: randomUUID(),
        correct_answers: 4,
      }),
    )
    await expectCode(client, '23514', () =>
      insert(client, 'experiment_progress', {
        ...own.experiment_progress,
        experiment_id: 'Invalid Slug',
      }),
    )
  } finally {
    await client.query('rollback')
  }
  console.log(
    'Verified catalog grants, policies, indexes, anonymous CRUD denial, owner CRUD, cross-user denial, protected timestamps, constraints and retry behavior. All fixtures rolled back.',
  )
}
