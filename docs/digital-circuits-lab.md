# Digital Circuits laboratory

Open **Laboratories → Digital Circuits** to select a guided experiment or the unscored sandbox. They use the same editable board and evaluator.

## Catalogue

| Category                     | Published lessons                                                                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Basic logic                  | AND, OR, NOT, NAND, NOR, XOR, XNOR, Universal gates, and De Morgan’s laws                                                                                            |
| Combinational circuits       | Half adder, Full adder, Half subtractor, Full subtractor, 2-to-1 multiplexer, 1-to-2 demultiplexer, 2-to-4 decoder, 4-to-2 encoder, and one-bit magnitude comparator |
| Expanded combinational logic | 4-to-1 multiplexer, 1-to-4 demultiplexer, 4-to-2 priority encoder, two-bit magnitude comparator, four-bit ripple-carry adder, and Boolean expression construction    |

The sandbox starts empty. Palette buttons add switches, fixed logic 0 and 1, seven gates, LEDs, probes or named output pins. Select a part to inspect its current signals, rename it, move it by coordinates or board click, or delete it. Select a wire to inspect or remove it. Add wires from an output to an input using the diagram or the inspector’s keyboard-operable buttons. Zoom, fit and board scrolling help with large layouts. The next unused placement slot avoids overlapping existing parts where space is available. Undo and redo retain up to 32 edit snapshots. Clear empties the board and Reset switches drives all switches low. Loading or resetting a template starts a fresh edit history.

## Configuration and simulation

Version 1 stores `{ version, components, wires }`. Each named component has a stable ID, a type and integer `x` and `y` coordinates. Switches also store a binary `value`. A wire stores a `from` and `to` endpoint, each with a component ID and pin name. Pin definitions specify input or output direction and one-bit width. The same version and topology checks apply to local and account restores.

The engine checks endpoints and directions, permits fan-out from an output, and rejects a second driver on an input. Removing a component removes its incident wires. Wire crossings do not connect. A deterministic topological sort detects cycles. If an edit introduces one, the board retains the previous valid circuit and displays the error. Evaluation uses the directed graph and produces pin values in dependency order. Coordinates and array order do not determine logic values. Independent components are ordered by stable ID.

Logic 0 and 1 are low and high. An undriven input has the abstract value X. A known 0 forces AND low and a known 1 forces OR high. XOR needs both inputs known. NAND, NOR, XNOR and NOT invert binary results and preserve X. SVG wire styles, pin values and the textual inspector render the same engine values. This model covers combinational digital logic. Its symbols and values do not measure physical voltage or propagation time.

The cap is 40 components, 80 wires and 28 characters per label. Coordinates are integers bounded at 1,400 horizontally and 1,040 vertically. History stays in the open workspace. Configurations contain no derived signals, evaluator caches or generated tables. They also pass the existing account payload size check.

## Truth tables and learning

The table enumerates every binary assignment to up to eight switches. Inputs and outputs are sorted by displayed label, then stable ID. Duplicate labels show their IDs in the headings. The first input column is the most significant bit of the enumeration index. The current switch combination is marked. Enumeration does not alter any switch or history entry. More than eight switches produces a limit message.

Each lesson has a circuit explanation, a worked template, an unfinished challenge and three original exam-style questions. Construction validation compares every row with an independently specified expected function. A functionally equivalent network passes. The universal-gate exercise also checks the active gate family separately for each output. The basic encoder reports an explicit Valid bit and masks invalid codes to 00. The priority encoder picks the highest numbered asserted input. The ripple adder takes two unsigned four-bit values and uses a constant zero carry-in. Its final carry is the fifth unsigned bit.

Loading a solved circuit, opening a page or generating a table leaves completion unchanged. To complete a lesson, load its challenge starter, build or repair the circuit, verify all combinations, then answer its checkpoint. The editor uses the shared activity clock and retryable progress metadata queue. The sandbox has no scored objectives and contributes nothing to dashboard completion denominators.

Guest and signed-in drafts use their own IndexedDB namespaces. Explicit account saves require confirmation and include topology, labels, switch settings and layout. Truth tables, live signals, raw answers and transient history remain in the browser. Account restores rebuild the graph from the saved configuration. No Supabase migration is required.

## Verification and limits

Run `npm test` for the published templates and engine. Fixtures check binary and unknown gate rows, fan-out, bad directions and references, duplicate drivers, cycles, serialization, NAND and NOR methods, both De Morgan pairs, arithmetic identities, encoder validity, routing, comparison and all 256 four-bit addition pairs.

Run `npm run test:e2e` with isolated Chromium for pointer and keyboard editing, checkpoint gating, narrow layouts, persistence, account consent, progress retry and regression checks. Account scenarios use synthetic records. Run `npm run build`, `npm run security:bundle`, and the dependency audit before release.

### Local performance

The production Vite guest build reported 127.93 kB gzip for the initial JavaScript, up from 126.01 kB in V3.2. The circuit route is a dynamic entry with 15.89 kB gzip of dedicated JavaScript and 0.79 kB of dedicated CSS. The initial bundle includes the catalogue and configuration validation.

| Warm desktop Node operation                                                  |   Median |      p95 |
| ---------------------------------------------------------------------------- | -------: | -------: |
| Compile and evaluate a six-component half adder                              | 0.009 ms | 0.013 ms |
| Compile and evaluate 40 components and 75 wires                              | 0.087 ms | 0.113 ms |
| Generate all 256 rows of the 34-component ripple adder from a compiled graph | 6.895 ms | 9.521 ms |

The Node measurements used 24 batches after warm-up. Each batch timed repeated calls and reported elapsed time per call. They measure the engine without React or browser rendering.

In the isolated 360 CSS-pixel Chromium viewport, a switch click reached the updated LED in 46 ms in one sample. A separate run rendered all 256 ripple-adder rows in 235 ms after clicking Generate truth table. These timings include automation and rendering. The grid stayed within the page width, and returning to the lesson after navigation built a fresh table only on request.

### Deferred work

Manual clocks, flip-flops, registers, counters, arbitrary feedback, buses, Karnaugh maps and design-file import are deferred. Sequential components require a separate edge-sampling and state-validation implementation. Physical Android hardware and screen readers on physical devices were not tested.

## References and licensing

The TypeScript evaluator and SVG symbols are original. This lab adds no dependency. Design research is recorded in the [V2 circuit review](research/digital-circuits.md) and [licensing register](research/licensing-and-attribution.md).

- Simulator and lab context [CircuitVerse](https://circuitverse.org/) · [NJIT Digital Logic Design Animations](https://digitalcommons.njit.edu/dld-animations/) · [University of the Philippines Logisim tutorial](https://digital.eee.upd.edu.ph/pages/logicLabs/logisim-tutorial.html)
- Combinational and sequential concepts [Open Book Project data routing](https://open-book-project.github.io/courses/csa_course/decoders-encoders-and-multiplexers.html) · [Open Book Project flip-flops](https://open-book-project.github.io/courses/csa_course/sequential-circuits-and-flip-flops.html) · [Renesas sequential logic](https://www.renesas.com/en/support/engineer-school/digital-circuits-03-sequential-logic) · [Adafruit sequential circuits](https://learn.adafruit.com/digital-circuits-4-sequential-circuits?view=all)
- Community perspectives [Computer Engineering discussion](https://www.reddit.com/r/ComputerEngineering/comments/1ee3mix/) · [Computer Science discussion](https://www.reddit.com/r/computerscience/comments/uhappo/) · [Logic learning discussion](https://www.reddit.com/r/ComputerEngineering/comments/dno0uj/)
