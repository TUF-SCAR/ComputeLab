# Approved project decisions

These decisions reflect the owner's approvals through V3.3.

- The owner's research assistant handles external research, educational standards, feature selection and preliminary planning. Codex implements, verifies, debugs and deploys. Limit new research to a specific implementation, dependency, security, licensing or compatibility question that the approved research or local tests cannot resolve.
- Use the [educational code standards](educational-code-standards.md) for all ComputeLab-authored teaching material. Keep learner-authored inputs intact.

- Build the essential Algorithms and Data Structures experiments first, then add expanded sorting, linear structures, trees, heaps, graphs and learning features as each stage passes its checks.
- Keep private experiment drafts device-local by default. Require an explicit, confirmed save before synchronizing a configuration to an account. Learning metadata follows the existing progress and quiz flow.
- Continue with the existing Supabase backend and Render Static Site at a target recurring budget of zero.
- Use an original TypeScript evaluator and HTML/SVG editor for [digital logic](digital-circuits-lab.md). Validate one-bit connections and evaluate acyclic combinational networks before introducing sequential state.
- Use a separate static runner origin for future Python execution work. Editable Python depends on passing the isolation release gate. Otherwise, execute fixed instructor-authored Python programs with editable data inputs. The fallback uses actual execution.
- Prioritize working laboratories before redesigning branding, navigation or account flows. Use the [deferred UI and UX backlog](research/deferred-ui-ux.md) for later work.
- Plan sequential implementation and verification through the release target before January 1, 2027. The four student team members are preparing for exams and AP ECET. Delivery cannot depend on parallel human development.
- Use Codex Browser for online research, website interaction and interactive browser verification. Workspace commands, builds and isolated headless tests are permitted. Keep personal browsers, desktop controls, unrelated files and accounts outside the workflow.
- Verified future changes may be committed and pushed directly to `main`. Preserve unrelated work, keep credentials and temporary files out of commits, and verify the remote revision and deployment.
