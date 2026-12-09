# System architecture

ComputeLab is a client-rendered single-page application. Render serves the HTML, CSS, and JavaScript. The browser communicates directly with Supabase for Auth and the Data API. PostgreSQL enforces authorization and data validity on those requests. Future simulators run locally within the browser.

## Browser application

- The shell owns navigation and route boundaries. Public pages render while the account client loads independently. Private pages wait for the initial session and redirect guests to sign in. Appearance settings work for guests.
- The browser client reads the public project origin and publishable key. Account and learning requests use the SDK session. PostgreSQL verifies ownership using the authenticated user ID from the request.
- Local storage holds the device theme and the session material managed by the Supabase SDK. IndexedDB holds temporary drafts and a queue of progress metadata, with queue entries scoped to the current account.
- Current account views request data when opened or retried. The client can retry or display a read failure. Public content requires neither an account nor a database query.
- The dashboard derives completion, time, streak, and quiz accuracy from the stored records. There is no analytics service or administrator route. A future administrator surface needs a dedicated trusted authorization boundary and aggregate-first reporting.

## Contribution boundaries

Add laboratory metadata and stable IDs in `src/labs/registry.ts`. Place isolated engines beside the corresponding laboratory when implemented and use the shared workspace as needed. Keep model and state transitions independent of React. SQL migration files change the database; update `src/supabase/types.ts` whenever exposed table shapes change.
