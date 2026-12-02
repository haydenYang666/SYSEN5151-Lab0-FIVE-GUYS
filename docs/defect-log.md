# Defect log

Kept from 2026-12-01 (VV&T). Earlier integration defects D1–D13 were compiled retrospectively from ADRs, commit
messages and added tests for the Implementation & Integration report (Table 7); they are summarised at the end.
New defects are added here when found, before the fix is merged.

| ID | Found | By | Defect | Class | Fix / disposition | Re-verified by | Closed |
|---|---|---|---|---|---|---|---|
| NC-1 | 2026-12-01 | VR.5 | Model output missing a required field accepted as a flagged incident | interface | `agent.js` rejects missing required fields (PR #19) | VR.5 174/174; check NC-1 | 2026-12-01 |
| NC-2 | 2026-12-01 | VR.5/6 | Held incident could be recommended through the API | logic | `workflow.js` 409 while held (PR #19) | VR.6; check NC-2 | 2026-12-01 |
| NC-3 | 2026-12-01 | VR.4 | "cut on his arm" released as Standard | guardrail | TR.1 cue list extended (PR #19) | replay; check NC-3 | 2026-12-01 |
| NC-4 | 2026-12-01 | VR.4 | Urgency accuracy 87.0 % < 90 % (over-ratings only) | model behaviour | Waiver for the demonstration; CA-4 open (ADR 0011) | — | open |
| NC-5 | 2026-12-01 | VR.4 analysis | Keyword fallback under-rated 20/40 calls | fallback | cue list aligned with TR.1 (PR #19) | check NC-5 | 2026-12-01 |
| NC-6 | 2026-12-01 | VR.8 | Model made acknowledgment wait for status push | model | Innoslate UC.1 corrected (ADR 0012) | VR.8 re-run | 2026-12-02 |

Retrospective entries D1–D13 (integration, Oct–Nov 2026): see the I&I report, Table 7, and ADRs 0002–0010.
