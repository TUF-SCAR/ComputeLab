# Database schema and authorization

The foundation migration creates six application tables in `public`. Each stores `user_id` and references `auth.users(id)` with cascading deletion when an account is deleted by the Auth administrator.

| Table                 | Identity and validation                                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`            | One optional row per user. Display name is trimmed and up to 60 characters. The Auth account owns the email address.                                        |
| `user_preferences`    | One optional row per user. Theme is system, light, or dark.                                                                                                 |
| `experiment_progress` | Unique owner, laboratory, and experiment. Time constraints and a merge trigger preserve the earliest start and completion and the latest access on retries. |
| `learning_sessions`   | UUID per activity interval, stable across retries. Duration is 1–7,200 seconds.                                                                             |
| `saved_experiments`   | UUID per save. Includes title, stable laboratory and experiment IDs, schema version and optional JSON object. A null configuration represents a bookmark.   |
| `quiz_attempts`       | UUID per attempt. Correct answers must be between zero and the number of questions.                                                                         |

Laboratory, experiment, and quiz IDs are validated slugs. The registry in the frontend defines available experiments and their individual configuration rules. V1 stores source records and derives summary statistics. Recent activity indexes support owner-scoped lookups. Timestamps use PostgreSQL `timestamptz`.

## Grants and policies

RLS is explicit on every application table. All table privileges are first revoked from PUBLIC, anonymous, authenticated, and service-role API roles. The migration then grants authenticated users SELECT and limited INSERT columns. Update columns are limited to profile, preference, progress, and saved experiment fields. DELETE is granted only for saved experiments. Learning and quiz activity is append-only for application users.

Each policy compares the owner column with `auth.uid()`. UPDATE policies check both the existing and proposed row. Anonymous traffic has no table access. Database-managed timestamps are protected by column permissions. Trigger functions live in a private schema with explicit empty search paths and no public execution grant. There are no roles or administrator fields in user-editable profiles.

## Applying and verifying

Use the project-specific migration commands in the README. The local runner obtains an advisory transaction lock and uses a checksum ledger in the private `computelab_migrations` schema. A failure rolls back the migration and its ledger entries. Existing ComputeLab tables without a ledger stop the runner for inspection.

`db:verify` checks catalog indexes, grants and policies, then exercises PostgreSQL as anonymous and two authenticated owners. Fixtures are random, use the reserved `.invalid` domain, and roll back in one transaction. Verification skips fixture writes on projects with active custom user triggers. It also checks live anonymous Data API responses for all six tables and does not use privileged API keys. See the [Supabase RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security).
