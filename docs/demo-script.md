# Demonstration script (UC.1 primary, UC.2 secondary)

Setup: `npm start`, then open `http://localhost:3000/caller.html` (Citizen phone) and `http://localhost:3000/`
(Coordinator console) side by side. With `ANTHROPIC_API_KEY` set the console shows the Claude agent; without it the
keyword stub runs and every step below still works.

## UC.1 Dispatch a rescue team (end to end)

| Step | Do | Expect |
|---|---|---|
| UC.1.1–UC.1.4 | On the caller page pick Fall Creek, say or type "Water rising in my basement, two adults and a child, my father has a leg injury", call | Read-back receipt with the report number |
| UC.1.5–UC.1.6 | In the console, structure the new report | Zone Fall Creek, needs medical + water rescue, urgency High |
| UC.1.7–UC.1.9 | Retrieve team status | Latest pushed status; stale teams (none at start) get a refresh request |
| UC.1.10–UC.1.13 | Request a recommendation | Rescue Team Echo with rationale, status report time, and (with a key) the Claude briefing |
| SR.6 check | Press send before approving | Blocked: the Coordinator has not approved |
| UC.1.14–UC.1.17 | Approve, then send | Dispatch order to Echo with location and task |
| UC.1.18–UC.1.19 | Acknowledge as Delta, then as Echo | Delta refused (not assigned); Echo accepted |
| UC.1.20–UC.1.21 | Look at the incident status | "Acknowledged by Rescue Team Echo" |

The same sequence through the API returns 201, 409, 201, 201, 409, 201, 200 (checked on a clean clone, 2026-11-30).

## UC.2 Coordinator completes an incident the AI could not structure

| Step | Do | Expect |
|---|---|---|
| UC.2.1–UC.2.2 | Call with location "somewhere on the hill, I'm not sure", "I slipped and I think my leg is broken" | Report registered |
| UC.2.3 | Structure it | Held for review: zone undetermined, Manual Handling Notice to the Coordinator |
| UC.2.4–UC.2.5 | Enter area Collegetown, urgency High, need medical; confirm | Details validated, incident released |
| UC.2.6 → UC.1.13 | Continue from the recommendation step of UC.1 | Recommendation made from the Coordinator's details |

## Stubbed elements (also marked in Innoslate project 584)

- **X.3 Rescue Teams** are simulated (`resource-status-source/teams.stub.js`); the console presses their buttons.
- **Keyword structurer** (`incident-structuring-agent/agent.stub.js`) replaces Claude when no key is set or the
  agent is unavailable or rate-limited (ADR 0009). It is simple, e.g. it counts 2 people for "two adults and a child".
- **Telephony** is out of scope; the Citizen uses the caller web page (ADR 0006).
- **UC.3** is an empty placeholder in the model with no code; **UC.4** is a model-only comparison scenario.
