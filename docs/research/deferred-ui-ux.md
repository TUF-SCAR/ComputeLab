# Deferred UI and UX backlog

## Functional routing reports

| Report                                          | December 12 verification                                                                                                                                                                          | Future acceptance criteria                                                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Guest Settings protected by authentication      | The deployed guest request to `/settings` showed Settings. The reviewed checkout declares it outside the protection group. Record the original report as not reproducible on V1 at this revision. | Preserve guest device theme access. Continue to guard account-specific preferences and password actions.                               |
| Not-found route inside the authentication guard | A direct request for a new unknown path showed Page not found as a guest. The wildcard declaration is outside the guard in the reviewed source. Record the report as not reproducible.            | An unknown URL displays a useful recovery page for guest and signed-in clients. Verify redirect behavior and host response separately. |

[Current routes](https://github.com/TUF-SCAR/ComputeLab/blob/562cbd782907db045655bed0bcea58668aa2dc10/src/app/app.tsx#L165-L187) · [Live site](https://computelab.onrender.com/)

## Design backlog

| Priority within redesign | Issue                                                              | Acceptance criteria                                                                                                                                                        |
| ------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High                     | Generic administration-style shell and public account navigation   | Public routes emphasize laboratories and experiment entry. Make account-only navigation contextual to sign-in state. Preserve purposeful guest-accessible controls.        |
| High                     | Auth screens embedded in the main shell and weak sign-in placement | Use a compact dedicated auth layout with a clear primary action, return destination, and focus/error behavior.                                                             |
| High                     | Workspaces lack experiment-specific structure                      | Test actual experiments first. Give each workspace an appropriate input, output and inspection layout with keyboard support on desktop and mobile.                         |
| Medium                   | Repetitive lab cards, generic homepage and weak previews           | Show meaningful previews from verified working experiments. Distinguish informational lab pages from usable lessons and revise the entry journey around a real first task. |
| Medium                   | Plain dashboard, profile, settings and saved-experiment views      | Improve hierarchy, readable summaries and clear action/empty states while preserving guest themes, privacy and authentication behavior.                                    |
| Medium                   | Insufficient visual identity                                       | Establish a consistent and accessible visual system after interaction flows stabilize. Include contrast, reduced motion and responsive criteria.                           |

Schedule this backlog after verified lab functionality. The research phase changed documentation only.
