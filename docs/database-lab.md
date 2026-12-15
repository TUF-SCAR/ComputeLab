# Databases and SQL laboratory

Open **Laboratories → Databases**. Each lesson uses a fresh instance of the same fictional college, with editable SQL, real result tables, guided checkpoints and optional practice questions.

| Lesson                        | Main concepts                                                        |
| ----------------------------- | -------------------------------------------------------------------- |
| Select, sort and limit        | SELECT, named columns, DISTINCT, ORDER BY and LIMIT                  |
| Filter rows                   | WHERE, AND, OR, NOT and condition grouping                           |
| Aggregate and group           | COUNT, SUM, AVG, GROUP BY and HAVING                                 |
| Inner join                    | Matching primary and foreign keys                                    |
| Left join and NULL            | Unmatched records, IS NULL and an additional FULL OUTER JOIN example |
| Insert, update and delete     | Affected rows, targeted changes and an explicit rollback trial       |
| Create tables and constraints | CREATE TABLE, PRIMARY KEY, FOREIGN KEY, NOT NULL, UNIQUE and CHECK   |
| Subqueries and query plans    | Scalar subqueries, an index example and actual planner diagnostics   |

Use the worked query and inspect its outcome to answer a checkpoint. The worker checks the guided statement and verifies its result against the lesson's expected rows before enabling the answer. Reset the seed if previous edits changed those expected rows. Exam-style questions give feedback independently of scored completion.

## Seed and SQL behavior

Seed version 1 contains four tables. `departments` identifies each teaching department by `department_id`. `students` records a name, marks and an optional department. `courses` identifies each course by `course_id`. `enrollments` uses the pair `(student_id, course_id)` as its primary key and has an optional score. The data includes duplicate marks, missing grades, a student without a department and a department without students. Tables shows the real key relationships for the current schema, including changes made by SQL.

The editor accepts one SQLite statement at a time. SELECT queries can use joins, aggregation and subqueries. The supported edit commands include INSERT, UPDATE, DELETE, CREATE TABLE, CREATE INDEX, ALTER TABLE, DROP TABLE and DROP INDEX. Supported SQL functions are defined by the [execution policy](../src/labs/databases/policy.ts). The edit lesson's **Try and roll back** opens a SQLite transaction, executes one edit, reports its trial outcome and rolls it back. Regular execution keeps a verified edit in the current workspace. Arbitrary transaction scripts, extension loading, virtual tables, connection pragmas and attachment/import commands are outside the supported subset.

Result tables report returned rows and mark truncation. Affected-row counts come from SQLite for INSERT, UPDATE and DELETE. The worked edits also read back the affected data or schema. Tables shows current table columns, key order and actual foreign-key references. Browse results have no guaranteed order without an explicit ORDER BY.

## Execution and visualization

The lab pins **SQL.js 1.17.0**, which reports **SQLite 3.54.1**. Vite loads the workbench on its experiment routes and starts a dedicated worker there. The worker loads separate JavaScript and Wasm assets from the site. SQLite executes inside that worker. No Supabase client or account configuration is imported there.

The worker validates request shapes and request IDs. The editor uses a single-statement boundary tokenizer, then SQLite compiles the statement with EXPLAIN. The lab checks the compiled program for supported operations and functions before preparing or executing user SQL. The worker gives SQLite a private connection for each request, enables foreign keys and disables trusted schemas. Successful edits must fit the database and response budgets before replacing the previous image. Failed edits leave the previous image available. The SQL subset is a deliberate application boundary for the pinned runtime.

- SQL input is capped at 8 KiB. Result tables display up to 250 rows and a response is capped at approximately 1 MiB. Truncation is reported.
- Database images are capped at 1 MiB, with up to 24 tables, 32 visible columns and 32 foreign-key columns per table. SQLite's native heap allocator is capped at 16 MiB. This does not measure total worker or browser memory.
- The ordinary query deadline is 1.8 seconds and the startup deadline is 12 seconds. Stop and timeout terminate the worker and recreate the seed. A missed deadline or manual stop loses the workspace's edits. The old worker cannot publish a stale result afterward.
- The **Logical walkthrough** evaluates bounded intermediate queries over the workspace data for the unchanged Select, Filter, Aggregate, Inner Join and Left Join examples. It shows transformations of the actual data. SQLite's physical execution sequence may differ. Custom SQL still shows its real result.
- The **Query plan** uses SQLite EXPLAIN QUERY PLAN for supported reads when output budget remains. It displays native planner rows and explains common terms. SQLite can change plan output across versions. A plan is a reported access strategy rather than runtime row history.

## Learning and storage

Successful execution records meaningful activity and a verified guided answer records completion. Opening a lesson reads prior progress and leaves completion unchanged. Guests keep drafts and completion on their device. Signed-in users use the existing retryable metadata queue and dashboard. Device drafts for each account and for guests are scoped separately.

Editor contents stay in IndexedDB by default. Explicit account saves confirm that the SQL text and seed version will be uploaded. Database images, result rows, walkthroughs and raw answers are excluded from account saves and progress events. Restoring a save returns its editor text on a fresh seed. Database mutations are kept in worker memory for the open lesson and are cleared by reload, navigation, reset or worker restart.

## Verification and licensing

Run `npm test` to verify the engine and protocol against fixed expected rows, including duplicate and NULL values, joins, subqueries, constraints, rollback, reset, limits and native errors. Run `npm run test:e2e` using isolated Chromium for Wasm loading, 360 CSS-pixel layout, keyboard access, stop and timeout recovery, progress and storage behavior. Account browser checks use synthetic records. Run `npm run build` and `npm run security:bundle` for the release. The educational examples have a separate reproducible verifier in the [README](../README.md).

The SQL.js runtime is MIT licensed. This site ships the [SQL.js license and notices](../public/licenses/sql-js.txt) and [authors](../public/licenses/sql-js-authors.txt). The SQLite core is public domain. See the [V2 licensing research](research/licensing-and-attribution.md).

One isolated Chromium run at a 360 CSS-pixel viewport measured 865 ms from the catalogue click to an enabled editor and 47 ms from keyboard execution to visible filtering results. These samples include browser automation and loopback delivery. The production Wasm is 688.28 kB raw and about 341 kB gzip. The worker is about 77 kB raw and 27 kB gzip. Chromium requested the Wasm on opening an experiment and made no Wasm request on the catalogue. Physical phone timing and total browser memory have not been measured.
