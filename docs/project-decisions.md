# Approved project decisions

The owner approved these decisions for V3.1 after the V2 research in commit `285450e`.

- Build the essential Algorithms and Data Structures experiments first, then add expanded sorting, linear structures, trees, heaps, graphs and learning features as each stage passes its checks.
- Keep private experiment drafts device-local by default. Require an explicit, confirmed save before synchronizing a configuration to an account. Learning metadata follows the existing progress and quiz flow.
- Continue with the existing Supabase backend and Render Static Site at a target recurring budget of zero.
- Use a separate static runner origin for future Python execution work. Editable Python depends on passing the isolation release gate. Otherwise, execute fixed instructor-authored Python programs with editable data inputs. The fallback uses actual execution.
- Prioritize working laboratories before redesigning branding, navigation or account flows. Use the [deferred UI and UX backlog](research/deferred-ui-ux.md) for later work.
- Plan sequential implementation and verification through the release target before January 1, 2027. The four student team members are preparing for exams and AP ECET. Delivery cannot depend on parallel human development.
- Use Codex Browser for online research, website interaction and interactive browser verification. Workspace commands, builds and isolated headless tests are permitted. Keep personal browsers, desktop controls, unrelated files and accounts outside the workflow.
