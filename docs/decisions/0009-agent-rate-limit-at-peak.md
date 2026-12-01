# ADR 0009 — Agent rate limit degrades structuring above 10 incidents per minute

Date: 2026-12-01 · Status: **proposed — team to decide** · Context: Implementation and Integration (Lab Manual Ch. 13)

## Divergence
`RESCUTECH_MAX_CALLS_PER_MIN` defaults to 20. Each UC.1 run makes two agent calls (structuring, briefing), so Claude
structures at most 10 incidents per minute. Above that the agent reports "unavailable" and F.2.2 uses the keyword
rules; the fallback is logged but nothing tells the Coordinator on the incident card.

Evidence (2026-11-30, mocked API): 15 incidents in one minute gave 20 API calls; 10 incidents structured by Claude,
5 by the keyword rules, 10 "rate limit reached" log entries.

## Why
The limit was set to protect the SyRD 2.5.1 budget on a public deployment. At the measured USD 0.0018 per call it is
far stricter than the budget needs (300 calls/month ≈ USD 0.55).

## Proposed decision
Raise the default to 60 calls per minute, keep the monthly budget cap, and show "structured by keyword rules" on the
incident card when the fallback is used. Add a volume requirement next to SyRD 2.5.1.

## Stale model entities
SyRD 2.5.1 flow-down (no volume requirement); TR.8 rating (peak volume not simulated).
