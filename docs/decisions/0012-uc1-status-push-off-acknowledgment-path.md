# ADR 0012 — UC.1.8 status push no longer precedes the acknowledgment in the model

Date: 2026-12-02 · Status: Accepted · Found by: VV&T VR.8 (NC-6)

## Context
In Innoslate, UC.1.8 *Push Status Update* (Triangular 30–300 s) and UC.1.18 *Acknowledge Dispatch Order* were
modelled as one serial chain in the Rescue Team lane. The Monte Carlo therefore made every acknowledgment wait for
a status push. The as-built system does not: a team pushes status through `PUT /api/teams/:teamId/status` whenever it
changes (F.2.3), and acknowledges an order through `POST /api/dispatch-orders/:id/acknowledgment` (F.2.5.3); neither
call waits for the other. VR.8 clause 2 failed on the unrepresentative model (p95 4.83 min vs UC.4 mean 4.59 min).

## Decision
Correct the model to the as-built behaviour: UC.1.18 moves to its own parallel branch (second Rescue Team lane);
UC.1.8 keeps its duration and its IO.3/IO.4 flows. No code change. The failed run stays in the record.

## Consequences
VR.8 re-run (1000 iterations, 2026-12-01): mean 3.30 min (SD 37.2 s, 95 % CI 3.26–3.34), p95 ≈ 4.52 min (linear
interpolation in the 4.17–5.00 min bin), clause 2 met with a small margin. UC.1.8 still runs inside UC.1, so a very
slow push can still extend the action's end time; the model is conservative there.
