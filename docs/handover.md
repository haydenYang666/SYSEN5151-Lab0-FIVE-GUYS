# Handover package

For someone outside the team who has to install, run and look after RescuTech. Build: `main` after PR #19.

## Install and operate
1. Install Node.js 18 or newer. Nothing else: the repository has no npm dependencies.
2. `git clone https://github.com/haydenYang666/SYSEN5151-Lab0-FIVE-GUYS.git && cd SYSEN5151-Lab0-FIVE-GUYS`
3. `npm test` — 64 checks with mocked APIs; all must pass.
4. `npm start` — console at `http://localhost:3000/`, caller phone at `http://localhost:3000/frontend/caller.html`.
5. Follow `docs/demo-script.md` for UC.1 and UC.2. Without keys the keyword structurer runs (cards show RULES).
6. Optional: set `ANTHROPIC_API_KEY` (and `OPENAI_API_KEY`) in the server environment only, restart, and check
   `GET /api/agent` reports `Anthropic Claude`.

Clean-machine check (2026-12-02): fresh clone of `6d101c9` into an empty directory, empty `HOME`, no environment
variables except `PATH`, Node 22: `npm test` 64/64, server up, both demonstrations completed (`measurements/vv-demo-2026-12-02.json`).

## Data dependencies
| Data | Source | Refresh assumption | What breaks when it changes |
|---|---|---|---|
| Rescue team roster and initial status | `resource-status-source/teams.stub.js` (5 fictional teams) | loaded at start and on `POST /api/reset`; teams push status while running | a team missing from the roster can never be recommended; wrong capabilities give wrong recommendations |
| Team status | `PUT /api/teams/:id/status` from each team | pushed on change; older than 10 min = stale and refreshed (F.2.3) | no pushes = stale flags and refresh requests; a team that stops pushing may be recommended from its last status |
| Zone list (area names and aliases) | `incident-structuring-agent/agent.stub.js` `ZONES` | static | a new or renamed area is not recognised: the incident is held for the Coordinator (UC.2), not guessed |
| TR.1 urgency cue list | `rescutech-orchestrator/functions/f2-2-*.js` `HIGH_CUES` | reviewed each season (see O&M) | cues missing = an injury rated Standard can be released (NC-3) |
| Claude model | Anthropic API, alias `claude-haiku-4-5` | the provider can update the alias at any time | accuracy, latency and cost can change without a code change: re-run VR.4 |
| Speech-to-text | OpenAI API | as above | transcripts change; typed reports still work |
| Map tiles, geocoding, routing | Esri, Photon, OSRM public services (ADR 0007) | no guarantee | map degrades; dispatch logic does not depend on it |
| Labelled verification calls | `tests/fixtures/vv-labeled-calls.json` | fixed (team labels, 2026-12-01) | none at run time; needed to repeat VR.4 |

## When not to trust the language model's output, and what the system does
| Condition | System behaviour |
|---|---|
| Output fails the tool schema or lacks a required field | withheld (422); Manual Handling Notice; Coordinator completes it (UC.2) |
| Zone contradicts the location the caller gave | withheld by TR.1; Coordinator completes it |
| Injury or vulnerability cue in the transcript but urgency Standard | withheld by TR.1 |
| Location not matched to a known area | held for the Coordinator; no recommendation until details are entered (NC-2 fix) |
| Negated mentions ("nobody is hurt") | may be withheld as a false alarm; the Coordinator releases it |
| Flooding without injury | often over-rated High (NC-4, about 13 %); the Coordinator can lower it |
| Agent unreachable, over budget or over 60 calls/min | keyword rules structure the call; the card shows RULES |
| Non-English calls, very long calls, attempts to instruct the model in the transcript | not verified; treat the output as unchecked and confirm by voice |
| The briefing text | never changes the recommended team; the team choice comes from the dispatch rules |

## Known limits
Telephony, coordinator authentication, record retention and offline queuing are not built (ADR 0008). State is in
memory only. Public map services receive the typed location (ADR 0007). Provider data agreements are not signed:
synthetic calls only until they are.
