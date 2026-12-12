# Simulation and learning integration

Add each experiment to the registry with its stable laboratory and experiment IDs, a title, objectives, a configuration version, and a runtime validator. Sample input and objective checks belong to the individual experiment. Use stable IDs once any record can refer to the experiment.

## Engine interfaces

`src/simulation/workspace.tsx` provides slots for a stage, instructions, inspector, and controls. A deterministic engine can expose a `PlaybackControls` adapter with play, pause, step, reset, speed, and seek. Interactive or event-driven engines can define their own state and commands. Future engines should have independent tests of state and output, before visualization is added.

The [Algorithms and Data Structures lab](algorithms-lab.md) uses the shared playback component with its own bounded semantic snapshots. Live structure operations commit independently and expose a replay of the last operation.

Isolate future programming execution with an interruptible and resource-limited runtime. Keep user code and SQL inside the future experiment runtime unless the user explicitly saves a configuration. Never run unrestricted user code in the page's JavaScript context.

## Tracking and persistence

- Read an unfinished experiment's recorded progress with `readExperimentProgress`. Use `loadSavedConfiguration` to validate a saved version before handing it to a compatible engine.
- Record progress at meaningful checkpoints. Supply fixed start and access timestamps with each event. Send completion only after the engine has verified the experiment's objectives.
- Use the activity clock with meaningful input events and document visibility changes. It limits continuous counting after the last interaction. Flush active seconds at checkpoints with a stable UUID per interval.
- Queue metadata with `queueLearningEvent`. Call `syncLearningEvents` at checkpoints and on reconnection when an authenticated lab is integrated. It processes a bounded batch, removes successful writes, and returns failed queue IDs plus a flag for another batch. Use a backoff between retries. The same session or quiz UUID can be retried and the progress merge keeps newer values.
- Use IndexedDB for device-local drafts, scoped by the caller's account or guest context. Version and validate draft payloads when loading them in a lab. Require explicit permission before uploading configurations to an account.
- Invoke `saveExperiment` only from a user's explicit save or bookmark action. It validates the registered version and JSON shape before sending a configuration. Keep the same save UUID on retry and pass null for a bookmark. Add a version conversion before accepting older configurations into a newer engine.

The dashboard reports recorded history and current published progress. Learning duration and quiz data are student-facing metrics derived from browser-reported activity. Future high-stakes assessment requires independent validation.
