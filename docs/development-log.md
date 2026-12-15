# Development log

## December 15, 2026

- Implemented the [Digital Circuits laboratory](digital-circuits-lab.md) with an editable TypeScript and SVG constructor, real truth tables, 24 guided lessons, and an unscored sandbox. Added construction checks, exam-style practice, device drafts and confirmed account saves.
- Established beginner-friendly educational code standards and rewrote the eight array lessons' C and Python examples as complete programs with expected output. Added a reproducible verifier for the displayed source and behavior.
- Recorded the owner's research and implementation responsibilities in the [project decisions](project-decisions.md).
- Implemented eight [SQLite lessons](database-lab.md) with a fictional seed, isolated worker execution, native result and schema views, logical walkthroughs and query plans. Integrated device drafts, explicit account saves and learning checkpoints with the existing infrastructure.

## December 14, 2026

- Added Learn, Implementation and Practice tabs to the eight array lessons. Each includes copyable C and Python functions and three original exam-style questions with answer explanations. Guided checkpoints and the simulation engines continue to use the V3.1 flow.
- Recorded the owner's authorization to commit and push verified changes directly to `main` in the [project decisions](project-decisions.md).

## December 12, 2026

- Implemented the Algorithms and Data Structures lab in successive array, expanded sorting, linear structure, tree and heap, and graph stages. Added shared trace playback, operation comparisons, checkpoints and recursion views.
- Connected versioned local drafts and confirmed account saves to the existing learning foundation. Integrated metadata-only progress and quiz attempts, retryable sync, and saved-configuration restore.
- Recorded the published catalogue, input bounds, correctness decisions and verification procedure in the [lab documentation](algorithms-lab.md). Updated the sequence and access requirements in the [project decisions](project-decisions.md).

## December 9, 2026

- Established the React and TypeScript frontend, public laboratory placeholders, Supabase account flows, and the learning dashboard and storage interfaces.
- Connected to the configured Supabase project through the session pooler with certificate and hostname verification. Matched the database project reference to the public URL and confirmed the publishable key and required email confirmation through live Auth settings.
- Applied the first migration to the empty public schema. Verified RLS and least-privilege grants, owner and cross-user operations, data constraints, indexes and duplicate handling. All SQL test fixtures rolled back. The live Data API rejected anonymous reads on all six tables.
- Validated the Static Site Blueprint against the published Render schema. Eight Playwright scenarios passed with synthetic Auth and Data API responses. The npm audit reported zero advisories. SMTP delivery and Render workspace validation remain release tasks.
