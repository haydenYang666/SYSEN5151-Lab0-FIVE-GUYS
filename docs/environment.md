# Toolchain (as built, 2026-12-01)

| Item | Choice | Version / pin |
|------|--------|---------------|
| Language / runtime | JavaScript on Node.js, no npm dependencies | `engines: node >= 18`; CI Node 20; verified on Node 22 |
| API | Node `http` server, `rescutech-orchestrator/server.js` | in repository |
| Front end | Static HTML/CSS/JS in `frontend/` | in repository |
| Map library | Leaflet via unpkg | 1.9.4 (pinned in `frontend/index.html`) |
| Map services | Esri World Dark Gray tiles, Photon geocoding, OSRM routing | public services, unversioned (ADR 0007) |
| Language model | Anthropic Messages API, `claude-haiku-4-5`, `anthropic-version: 2023-06-01` | provider alias; keyword stub without a key |
| Speech-to-text | OpenAI `/v1/audio/transcriptions`, `gpt-transcribe` | provider alias; typed report without a key (ADR 0006) |
| Rescue team data | `resource-status-source/teams.stub.js`, five fictional teams | in repository (stub) |
| CI | GitHub Actions, `.github/workflows/tests.yml` | `checkout@v4`, `setup-node@v4`, `setup-python@v5`, pytest (unpinned) |
| Hosting | Render web service, `render.yaml` | free plan |
| Coding assistants | Claude (Cowork, Claude Code) | provenance in `docs/prompt-log.md` and the I&I report |

ADR 0001 (local model) is superseded by the hosted agent and ADR 0006.
