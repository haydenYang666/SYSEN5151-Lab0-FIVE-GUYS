# ADR 0010 — Documentation and measurement records lagged the build

Date: 2026-12-01 · Status: accepted · Context: Implementation and Integration (Lab Manual Ch. 13)

## Divergence (found during integration review)
- `docs/environment.md` still described the Milestone 1 toolchain (model "stub", `ci.yml`). **Fixed in this change.**
- README listed four test suites. **Fixed in this change** (seven suites, setup, data seeding, model start-up).
- `docs/traceability.md` said the product has no maps. **Fixed in this change** (see ADR 0007).
- ADR 0001 was still "Proposed". **Marked superseded in this change.**
- `measurements/uc1-summary.md` (2026-11-12) uses the 16-step UC.1 numbering; it is a dated record and is kept as
  measured. The Modeling and Simulation results in Innoslate also come from the earlier UC.1.
- The UC.1 sequence diagram does not draw UC.1.7 and UC.1.8, because IO.3 and IO.4 are optional (non-trigger)
  flows since the M&S redesign.

## Stale model entities
Simulation entities of UC.1 (old step numbering); UC.1 sequence diagram (UC.1.7, UC.1.8 not drawn).
