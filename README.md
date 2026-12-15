# ComputeLab

**ComputeLab — Interactive Virtual Laboratory for Computer Engineering** is a fifth-semester Diploma in Computer Engineering major project. Students will change inputs, observe intermediate states, and connect theory to practice across algorithms and data structures, programming, databases, and digital circuits.

## Team

- K. Rakendu Vadan
- P. Bahumick Gnana Charan
- P. Teja Rao
- V. Mohith

## Current status

V3.3 includes 19 [Algorithms and Data Structures experiments](docs/algorithms-lab.md), eight [Databases and SQL lessons](docs/database-lab.md), and 24 [Digital Circuits lessons](docs/digital-circuits-lab.md) plus a free-form circuit sandbox. Guests can run lessons and keep device drafts. Signed-in students can track progress and explicitly save configurations to their accounts. Programming is in development. The project targets an initial release before January 1, 2027, with zero recurring cost.

## Local development

Use Node.js 24. The tested release is in `.node-version`. Install dependencies and start the app from this directory.

```sh
npm ci
npm run dev
```

Open the local Vite address, normally `http://localhost:5173`. If you already have a local `.env`, keep it. Otherwise use `.env.example` to create an ignored `.env` file and fill in the values from the dedicated Supabase project.

| Variable                        | Used by                                                                                  |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Browser, Supabase HTTPS project origin                                                   |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser, Supabase publishable API key                                                    |
| `DATABASE_URL`                  | Local migration commands, Supabase direct or session pooler URL with an encoded password |
| `DATABASE_PASSWORD`             | Local database administration and password consistency check                             |
| `SUPABASE_DB_CA_FILE`           | Local migration commands, optional path to a trusted Supabase root CA PEM                |

Guest browsing and local theme settings work without account configuration. Keep the two database values outside frontend build environments.

## Supabase and migrations

1. Use the project dashboard's **Connect** panel to obtain the **Session pooler** URL on port 5432, or use the direct connection if your network supports it.
2. Download the public root CA in **Database → Settings → SSL Configuration → Download certificate**. Set `SUPABASE_DB_CA_FILE` to its local path. The scripts also accept a path provided by `sslrootcert` in the URL. On PowerShell use `$env:SUPABASE_DB_CA_FILE = 'C:/path/to/prod-ca-2021.crt'`.
3. Run `npm run db:inspect`, `npm run db:migrate`, and `npm run db:verify`. The runner checks the shared project reference, the live Auth key, the database roles, and the TLS certificate. It applies versioned SQL atomically and tracks its checksum. Apply new changes as new migration files.
4. Keep the Data API and the email provider enabled. Require email confirmation and check the redirect and SMTP settings in [Authentication](docs/authentication.md).

See [Database schema and authorization](docs/database.md) and the official [Supabase PostgreSQL connection guide](https://supabase.com/docs/guides/database/psql).

## Checks and production build

Follow the [educational code standards](docs/educational-code-standards.md) for student-facing examples. Run `python scripts/verify-educational-code.py` with Node.js 24, Python 3 and GCC or Clang to verify the displayed C and Python programs. Set `CC` to select the compiler.

| Command                           | Purpose                                                             |
| --------------------------------- | ------------------------------------------------------------------- |
| `npm run lint`                    | Lint source, scripts, configuration, and tests                      |
| `npm run typecheck`               | Type-check TypeScript in strict mode                                |
| `npm test`                        | Run Vitest unit tests                                               |
| `npx playwright install chromium` | Install the local test browser                                      |
| `npm run test:e2e`                | Run Playwright against a static preview and synthetic API responses |
| `npm run format:check`            | Check formatting                                                    |
| `npm run format`                  | Apply formatting                                                    |
| `npm run build`                   | Type-check and build the static site into `dist`                    |
| `npm run security:bundle`         | Scan `dist` for privileged values and known secret patterns         |
| `npm run preview`                 | Preview the production build locally                                |
| `npm audit`                       | Check the dependency tree against npm's current advisory database   |

Use isolated headless Chromium for the automated suite and Codex Browser for interactive verification under the [approved access rules](docs/project-decisions.md). Browser tests use synthetic authentication and database responses.

## Render static hosting

When ready to release, select **New → Blueprint** in Render and connect the Git repository containing `render.yaml`. The Blueprint creates one Static Site with build command `npm ci && npm run build`, publish directory `dist`, and an `/*` rewrite to `/index.html`. Supply the two public Supabase variables when prompted.

Once the site has its final HTTPS address, use that origin as the Supabase Auth **Site URL**. Add full URLs for `/auth/confirm` and `/reset-password` to the allowed redirect list, plus localhost equivalents for local development. See [Authentication](docs/authentication.md) and the [Render Blueprint reference](https://render.com/docs/blueprint-spec).

## Repository structure

```text
src/app/                 Application shell, routes, home, and theme
src/auth/                Supabase sessions, guards, and account forms
src/account/             Profile, settings, and reusable account reads
src/labs/                Laboratory pages and experiment registry
src/learning/            Dashboard, records, activity clock, and IndexedDB
src/shared/              Accessible shared UI
src/simulation/          Workspace and engine interface foundations
src/supabase/            Browser configuration, client, and database types
supabase/migrations/     Versioned PostgreSQL schema and policies
scripts/                 Local database, authorization, and bundle tools
tests/                   Unit tests and Playwright browser checks
docs/                    Architecture, scope, references, and development log
```

The frontend uses React, strict TypeScript, Vite, Tailwind CSS, React Router, Lucide, and Motion. The backend uses Supabase Auth and PostgreSQL through the official Supabase JavaScript client. Dependency versions are pinned in `package.json` and `package-lock.json`.

Read the [architecture](docs/architecture.md), [scope and roadmap](docs/roadmap.md), [simulation and learning integration](docs/simulations.md), [references](docs/references.md), and [development log](docs/development-log.md).
