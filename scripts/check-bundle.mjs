import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const secretNames = [
  'DATABASE_PASSWORD',
  'DATABASE_URL',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY',
  'SERVICE_ROLE_KEY',
]
const secrets = secretNames
  .map((name) => process.env[name])
  .filter((value) => value && value.length >= 6)
const encoded = secrets.flatMap((value) => [
  value,
  encodeURIComponent(value),
  JSON.stringify(value).slice(1, -1),
])
const patterns = [
  /postgres(?:ql)?:\/\//i,
  /sb_secret_[A-Za-z0-9_-]+/,
  /DATABASE_PASSWORD|DATABASE_URL|SUPABASE_SERVICE_ROLE_KEY/,
]

async function checkDirectory(directory) {
  let files = 0
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files += await checkDirectory(path)
    else {
      const data = await readFile(path, 'utf8')
      if (
        encoded.some((value) => data.includes(value)) ||
        patterns.some((pattern) => pattern.test(data))
      ) {
        throw new Error(
          'Privileged database or API configuration pattern found in production output.',
        )
      }
      files += 1
    }
  }
  return files
}

const files = await checkDirectory('dist')
if (!files) throw new Error('The production build output is empty.')
console.log(
  `Scanned ${files} production files. No configured privileged values or known secret patterns found.`,
)
