# ADR 0009 — Agent rate limit raised so structuring keeps up with peak volume

Date: 2026-12-01 · Status: **accepted (team decision, 2026-12-01)** · Context: Implementation and Integration (Lab Manual Ch. 13)

## Divergence found
`RESCUTECH_MAX_CALLS_PER_MIN` defaulted to 20. Each UC.1 run makes two agent calls (structuring, briefing), so
Claude structured at most 10 incidents per minute. Above that the agent reported "unavailable" and F.2.2 used the
keyword rules. The fallback was visible (the incident card shows a RULES tag instead of CLAUDE, and the log records
it) but structuring quality dropped exactly at storm peak.

Evidence (2026-11-30, mocked API): 15 incidents in one minute gave 20 API calls; 10 incidents structured by Claude,
5 by the keyword rules.

## Why the limit existed
It was set to protect the SyRD 2.5.1 budget on a public deployment. At the measured USD 0.0018 per call it was far
stricter than the budget needs.

## Decision
- Default raised to **60 calls per minute** (30 incidents per minute) in `agent.js` and `render.yaml`.
- The monthly budget cap (`RESCUTECH_BUDGET_USD`, default 50) is unchanged and still stops all calls when reached.
- The fallback stays visible on the incident card (RULES tag) and in the log.

Re-test (2026-12-01, mocked API): 15 incidents in a minute, all 15 structured by Claude (30 calls); 35 incidents in a
minute, 30 by Claude and 5 by the keyword rules.

## Stale model entities
SyRD 2.5.1 flow-down has no volume requirement; TR.8 (peak volume) is still not simulated. To be addressed in the
verification work (Ch. 14).
