# RescuTech — Disaster Response Agent Orchestrator

**SYSEN 5151 · Fall 2026 · Team 15 (FIVE GUYS)** — Hayden Yang, Yu Cici Fu, Xinyuan Zhao, Yanda Shen, Xinze Fan
MBSE model: Innoslate project 584 · Primary use case: **UC.1 Coordinator Dispatches Resources to a Distress Report**

## 1. Operational concept

The RescuTech Disaster Response Agent Orchestrator (S.1) is an AI-assisted decision-support prototype for
municipal emergency response. A simulated severe-snowstorm scenario in Tompkins County provides the
operational context; it does not imply verified local procedures or an established municipal partnership.
A Citizen (X.1) submits a distress report through Interface 1. RescuTech registers it, structures the
incident, and requests resource status from Rescue Teams (X.3) through Interface 4. It evaluates the
teams' suitability and presents a recommendation with its rationale to the Emergency Coordinator (X.2)
through Interface 3. The Emergency Coordinator retains final authority: only after approval does
RescuTech issue the dispatch order to the assigned Rescue Team, which acknowledges receipt. The
operational workflow ends when that acknowledgment is recorded and shown to the coordinator.
Acknowledgment does not confirm departure, arrival, or rescue completion; physical rescue remains outside
the software boundary.

## 2. Run it on a clean machine

Tested on a fresh Linux container with Node 22 and nothing else installed (2026-12-01). The repository has **no
npm dependencies**, so there is nothing to install and nothing to pin besides Node itself (`engines: node >= 18`;
CI uses Node 20).

```bash
git clone https://github.com/haydenYang666/SYSEN5151-Lab0-FIVE-GUYS.git
cd SYSEN5151-Lab0-FIVE-GUYS
npm test           # 64 checks, all with mocked APIs (no key, no network):
                   #   12 need-linked acceptance (N/SR) + 5 contract (C) + 17 F.2.5 requirement (CRD/SR)
                   #   + 9 agent (A) + 7 speech-to-text (S) + 4 UC.2 (U) + 11 system requirement (SyRD)
npm start          # http://localhost:3000 coordinator console, http://localhost:3000/frontend/caller.html citizen phone
npm run test:py    # the 17 F.2.5 requirement checks as pytest tests, one per requirement ID (needs pytest)
npm run generate:stubs   # regenerate contracts/generated/ after changing contracts/api-v1.yaml
```

CI (`.github/workflows/tests.yml`) runs every suite, pytest and a 5-run measurement smoke test on every push.

**Data seeding.** The five simulated rescue teams (`resource-status-source/teams.stub.js`, fictional) are loaded
into memory when the server starts and have pushed their status at that moment. `POST /api/reset` reloads them.
Scripted calls for measurement are in `tests/fixtures/distress-calls.json`. Nothing is written to disk; a restart
clears all incidents.

**Model start-up.** Both models are hosted, so nothing is started locally. Set the keys in the server environment
only (never in the repository, never in the browser):

| Variable | Default | Effect |
|---|---|---|
| `ANTHROPIC_API_KEY` | unset | Claude structures incidents (UC.1.6) and words the briefing (UC.1.11); unset = keyword stub |
| `RESCUTECH_MODEL` | `claude-haiku-4-5` | Claude model |
| `RESCUTECH_BUDGET_USD` | 50 | monthly language-model budget (SyRD 2.5.1) |
| `RESCUTECH_MAX_CALLS_PER_MIN` | 60 | agent calls per minute; 2 calls per incident, so 30 incidents per minute (ADR 0009) |
| `OPENAI_API_KEY` | unset | hosted speech-to-text on the caller page (UC.1.2, ADR 0006); unset = typed report |
| `RESCUTECH_STT_BUDGET_USD` | 5 | monthly speech-to-text budget |
| `PORT` | 3000 | HTTP port |

`GET /api/agent` and `GET /api/transcriber` report what is active. The demonstration script for UC.1 and UC.2 is
`docs/demo-script.md`; stubbed elements are listed there. Data dependencies, the conditions under which the
model output must not be trusted, and known limits are in `docs/handover.md`.

You can also open `frontend/index.html` directly from disk; it then runs the same route table in the page.

### Claude rescue agent (UC.1.6 structuring and the UC.1.11 recommendation briefing)

```bash
export ANTHROPIC_API_KEY=...        # your own key; never commit it
npm start                           # top bar shows "Claude agent · claude-haiku-4-5"
```

Without the key the server and the static page use the keyword stub (`incident-structuring-agent/agent.stub.js`).
The agent only fills the structured-incident schema and words the briefing; F.2.2 validates its output (invalid
output goes to manual handling, SyRD 2.3.1/2.3.3), the team is chosen by fixed rules, dispatch never calls the model
(CRD 2.3.1), and calls stop at `RESCUTECH_BUDGET_USD` per month (default 50, SyRD 2.5.1).
Cloud deployment: `render.yaml` (Render Blueprint); set `ANTHROPIC_API_KEY` in the Render dashboard.

### Measured behavior (Modeling and Simulation, Lab Manual 10.4)

```bash
ANTHROPIC_API_KEY=... npm run measure   # 30 UC.1 runs against the real server
```

Writes `measurements/uc1-runs.csv` (every stage of every run) and `measurements/uc1-summary.md` (measured vs the
Innoslate simulation parameters). Timing spans sit at the participant boundaries of the UC.1 sequence diagram
(`GET /api/timings`). Human actions are not timed; voice intake is represented by its transcript (ADR 0005).

The front end is a single dispatch console. Following the course rule for the final demo, it shows no model
tracing: function, asset, use-case and requirement IDs stay in the code comments, the logs, the tests and
`docs/traceability.md`, not on screen.

The console runs UC.1 from the caller's phone to the team's acknowledgment: incident queue and activity log on the
left, the Tompkins County map and unit status board in the centre, and on the right the incident card with the next
action. If the AI triage contradicts what the caller said (TR.1 guardrail), the call is stopped for manual handling.

## 3. Repository layout — one directory per model element

| Directory | Model element | Role | Status |
|-----------|---------------|------|--------|
| `rescutech-orchestrator/` | S.1 RescuTech | Service layer: orchestration of the internal flows (`workflow.js`), REST routes (`routes.js`), server | Real |
| `rescutech-orchestrator/functions/` | F.2.1–F.2.5, first-level functions of F.2; F.2.5.1–F.2.5.4, second-level functions of F.2.5 | One module per function (`f2-N-…`, `f2-5-N-…`), each performed by one asset (S.1.N, S.1.5.N); modules talk only through `contracts/api-v1.yaml` | Real (F.2.2/F.2.4 call stubs) |
| `contracts/` | Internal flows IO.10–IO.17 | Internal interface contract v1 (OpenAPI) and stubs generated from it | Real |
| `scripts/` | — | Stub generator and its dependency-free YAML reader | — |
| `incident-structuring-agent/` | S.1.2 mechanism (and S.1.4 briefing) | `agent.js`: Claude rescue agent (structuring + recommendation briefing, schema-checked, budget-capped); `agent.stub.js`: keyword fallback with the same schema | Real with API key, stub otherwise |
| `measurements/` | Modeling and Simulation (Lab Manual 10.4) | `scripts/measure-uc1.js` output: per-stage timings of 30 UC.1 runs and the measured-vs-simulated table | Generated |
| `resource-status-source/` | X.3 Rescue Team as status source | Five fictional teams | Stub |
| `frontend/` | X.1, X.2, X.3 user interfaces (Interfaces 1, 3, 4) | Citizen phone, coordinator console, team tablet | Real |
| `tests/` | SR.12; S.1.5 CRD | Need-linked acceptance checks; contract conformance checks; F.2.5 requirement checks named by requirement ID (`functional-requirements.spec.js`, `test_functional_requirements.py`) | Real |
| `docs/` | — | Context inventory, walking skeleton call list, traceability, route table, prompt log, decisions | — |

## 4. API (one route per sequence-diagram message group)

| Method and path | UC.1 messages | Requirement |
|-----------------|---------------|-------------|
| `POST /api/distress-reports` (`channel: voice` transcript or text) | UC.1.1–1.4 | SR.1, SR.2 |
| `POST /api/distress-reports/:id/incident` | UC.1.5–1.6 (Claude agent or stub) | SR.3 |
| `PUT /api/teams/:teamId/status` | UC.1.8 Push Status Update | SR.10 |
| `POST /api/incidents/:id/status-requests` | UC.1.7 Retrieve Latest Team Status | SR.10 |
| `PUT /api/incidents/:id/team-status/:teamId` | UC.1.8 (refresh reply) | SR.10 |
| `GET /api/timings`, `POST /api/timings/reset` | Instrumentation (Lab Manual 10.4) | — |
| `GET /api/agent` | Agent status and spend (SyRD 2.5.1) | 2.5.1 |
| `POST /api/incidents/:id/recommendation` | UC.1.9–1.13 | SR.4, SR.5, SR.10 |
| `POST /api/recommendations/:id/approval` | UC.1.14 | SR.6 |
| `POST /api/recommendations/:id/dispatch-order` | UC.1.15–1.17 (409 without approval) | SR.6, SR.8 |
| `POST /api/dispatch-orders/:id/acknowledgment` | UC.1.18–1.19 | SR.9 |
| `GET /api/dispatch-orders/:id/status` | UC.1.20–1.21 | SR.7 |

### Internal interfaces (Lab 7, `contracts/api-v1.yaml`)

The first-level IDEF0 of F.2 has five internal flows, and the second-level IDEF0 of F.2.5 adds three more. Each one
crosses a module boundary only through an operation of the contract; `tests/contract.spec.js` checks every call against the schemas. See
`docs/decisions/0003-*.md` and `0004-*.md` for where the contract changed the code.

| Flow | From → To | Contract operation |
|------|-----------|--------------------|
| IO.10 Registered Report | F.2.1 → F.2.2 | `structureIncident` (request) |
| IO.11 Incident Resource Needs | F.2.2 → F.2.3 | `structureIncident` (response) → `retrieveLatestTeamStatus` (request) |
| IO.12 Structured Incident | F.2.2 → F.2.4 | `structureIncident` (response) → `recommendResourceAssignment` (request) |
| IO.13 Current Resource Availability | F.2.3 → F.2.4 | `getCurrentResourceAvailability` (response) → `recommendResourceAssignment` (request) |
| IO.14 Proposed Assignment | F.2.4 → F.2.5 | `recommendResourceAssignment` (response) → `acceptProposedAssignment` (request) |
| IO.15 Authorized Dispatch Order | F.2.5.1 → F.2.5.2 (C.9) | `compileAuthorizedDispatchOrder` (response) → `issueDispatchOrder` (request) |
| IO.16 Issued Order Record | F.2.5.2 → F.2.5.3 (C.10) | `issueDispatchOrder` (response) → `verifyDispatchAcknowledgment` (request) |
| IO.17 Verified Acknowledgment | F.2.5.3 → F.2.5.4 (C.11) | `verifyDispatchAcknowledgment` (response) → `reportDispatchStatus` (request) |

The entry-point audit (`docs/route-table.md`, Lab 6) maps every route above to UC.1; four extra routes
(`/api/health`, `/api/reset`, `/api/teams`, `/api/log`) are a demonstration and test harness (ADR 0002).

## 5. Intended use, limitations, and responsibilities (SR.11)

- **Intended use:** coursework prototype demonstrating the modeled UC.1 dispatch-support workflow.
- **Supported capabilities:** the UC.1 normal path, plus the SR.6 block on unapproved dispatch.
- **Known limitations:** simulated data only; keyword structuring is not yet a language model; distances
  use a simulated grid; no rejection or reassignment flow; in-memory state; not validated with real users.
- **Responsibilities kept by people:** the Emergency Coordinator approves every dispatch; the municipality
  would own adoption, operation, and data decisions.

See `SPEC.md`, `docs/context.md`, `docs/walking-skeleton.md`, `docs/traceability.md`, and `docs/prompt-log.md`.
