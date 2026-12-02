/*
 * VV&T: replays the recorded live Claude outputs (vv-claude-runs.csv from scripts/vv-claude-run.js) through the
 * current F.2.2 checks with a mocked API, so a guardrail change can be re-verified without new model calls.
 * Only rows that were released in the live run carry a complete output; withheld rows are replayed as withheld.
 * Usage: node scripts/vv-replay.js runs.csv
 */
'use strict';
var fs = require('fs');
var Routes = require('../rescutech-orchestrator/routes.js');
var Agent = require('../incident-structuring-agent/agent.js');
var calls = {}; JSON.parse(fs.readFileSync(__dirname + '/../tests/fixtures/vv-labeled-calls.json', 'utf8')).calls.forEach(function (c) { calls[c.id] = c; });
function parse(line) { var out = [], cur = '', q = false; for (var i = 0; i < line.length; i++) { var ch = line[i];
  if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
  else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }
var lines = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n'); var head = parse(lines[0]);
var rows = lines.slice(1).map(function (l) { var v = parse(l), o = {}; head.forEach(function (h, i) { o[h] = v[i]; }); return o; });
function mocked(output) { return function (url, o) { var b = JSON.parse(o.body);
  return Promise.resolve({ status: 200, json: function () { return Promise.resolve({ content: [{ type: 'tool_use', name: b.tools[0].name, input: output }], usage: { input_tokens: 1, output_tokens: 1 } }); } }); }; }
(async function () {
  var res = { rows: rows.length, released: 0, held: 0, wrongZoneReleased: 0, underRatedReleased: 0, urgencyCorrect: 0, zoneCorrect: 0, zoneKnown: 0, newlyWithheld: [] };
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], c = calls[r.id];
    if (r.http === '422') { res.held++; continue; }
    var missing = r.missing ? r.missing.split('|') : [];
    var out = { location: c.location, zoneKey: r.zone || 'unknown', assistanceNeeded: 'recorded', requiredCapabilities: r.caps ? r.caps.split('|') : [],
                urgency: r.urgency, peopleCount: r.people === '' ? null : Number(r.people), missing: missing.filter(function (m) { return !/zone|assistance/.test(m); }) };
    var a = Routes.createApi({ agent: Agent.createAgent({ apiKey: 'k', env: {}, fetch: mocked(out), maxCallsPerMin: 1e6 }) });
    var rep = a.handle('POST', '/api/distress-reports', { location: c.location, transcript: c.transcript }).body;
    var inc = await a.handleAsync('POST', '/api/distress-reports/' + rep.report.id + '/incident');
    var id = inc.body.incidentId || inc.body.id;
    a.handle('POST', '/api/incidents/' + id + '/status-requests');
    var rec = await a.handleAsync('POST', '/api/incidents/' + id + '/recommendation');
    if (rec.status !== 201) { res.held++; if (inc.status === 422) res.newlyWithheld.push(r.rep + ':' + r.id); continue; }
    res.released++;
    if (c.zone !== 'unknown') { res.zoneKnown++; if (r.zone === c.zone) res.zoneCorrect++; else res.wrongZoneReleased++; } else if (r.zone && r.zone !== 'unknown') res.wrongZoneReleased++;
    if (r.urgency === c.urgency) res.urgencyCorrect++;
    if (c.urgency === 'High' && r.urgency === 'Standard') res.underRatedReleased++;
  }
  console.log(JSON.stringify(res, null, 1));
})();
