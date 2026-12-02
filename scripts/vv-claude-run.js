/*
 * VV&T VR.4: statistical check of the live Claude structuring path on the operating product.
 * Runs every labelled call in tests/fixtures/vv-labeled-calls.json through the real route handler
 * (POST /api/distress-reports, then the Claude agent around POST /api/distress-reports/:id/incident),
 * REPS times, and writes one CSV row per run. The success criteria are fixed in the VV&T report before the run.
 *
 * Needs ANTHROPIC_API_KEY in the environment (never printed, never written). Cost: about USD 0.002 per call.
 * Usage: node scripts/vv-claude-run.js [reps=3] [out.csv]
 */
'use strict';
var fs = require('fs');
var path = require('path');
var Agent = require('../incident-structuring-agent/agent.js');
var Routes = require('../rescutech-orchestrator/routes.js');

var REPS = Number(process.argv[2] || 3);
var OUT = process.argv[3] || path.join(process.cwd(), 'vv-claude-runs.csv');
var data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tests', 'fixtures', 'vv-labeled-calls.json'), 'utf8'));

if (!process.env.ANTHROPIC_API_KEY) { console.error('ANTHROPIC_API_KEY is not set'); process.exit(1); }
var agent = Agent.createAgent({ maxCallsPerMin: 1000, budgetUsd: 2 });   // cap this run at USD 2
var api = Routes.createApi({ agent: agent });

function csv(v) { v = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
var header = ['rep', 'id', 'truth_zone', 'truth_urgency', 'truth_caps', 'truth_people', 'http', 'outcome', 'source',
              'zone', 'urgency', 'caps', 'people', 'missing', 'reason', 'latency_ms'];
var rows = [header.join(',')];

(async function () {
  for (var rep = 1; rep <= REPS; rep++) {
    for (var i = 0; i < data.calls.length; i++) {
      var c = data.calls[i];
      var r = api.handle('POST', '/api/distress-reports', { location: c.location, transcript: c.transcript, channel: 'voice' });
      var t0 = process.hrtime.bigint();
      var inc = await api.handleAsync('POST', '/api/distress-reports/' + r.body.report.id + '/incident');
      var ms = Number(process.hrtime.bigint() - t0) / 1e6;
      var b = inc.body || {};
      var outcome = inc.status === 422 ? 'withheld' : (b.status === 'STRUCTURED' && b.missing && b.missing.length ? 'flagged' : (b.status || 'other'));
      var zoneKey = b.zone ? Object.keys(require('../incident-structuring-agent/agent.stub.js').ZONES).filter(function (k) {
        return require('../incident-structuring-agent/agent.stub.js').ZONES[k].name === b.zone.name; })[0] : (inc.status === 422 ? '' : 'unknown');
      rows.push([rep, c.id, c.zone, c.urgency, c.caps.join('|'), c.people, inc.status, outcome, b.source || '',
                 zoneKey, b.urgency || '', (b.requiredCapabilities || []).join('|'), b.peopleCount, (b.missing || []).join('|'),
                 b.error || b.reason || '', ms.toFixed(1)].map(csv).join(','));
      process.stdout.write('.');
    }
    process.stdout.write(' rep ' + rep + ' done\n');
  }
  fs.writeFileSync(OUT, rows.join('\n') + '\n');
  var st = agent.status();
  console.log('Wrote ' + (rows.length - 1) + ' runs to ' + OUT);
  console.log('Claude calls: ' + st.calls + ', failures: ' + st.failures + ', spent about USD ' + st.spentUsd + ', model ' + st.model);
})();
