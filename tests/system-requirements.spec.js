/*
 * System requirement checks named by SyRD.1 ID, for requirements that had no check of their own
 * (the CRD and SR checks cover the rest; see docs/traceability.md). No network and no API key needed.
 * Run: node tests/system-requirements.spec.js
 *   SyRD 1.2.2  A team whose status is stale gets a Status Refresh Request (IO.3); fresh teams do not
 *   SyRD 2.1.2  A distress report needs only the two SR.1 fields (location, description); missing either is refused
 *   SyRD 2.1.3  A team status push needs only the three SR.10 fields; a push missing one is accepted but flagged
 *   SyRD 2.1.4  When no team matches, the Coordinator is notified and no assignment is proposed
 *   SyRD 2.1.5  The delivery documentation covers intended use, limitations and responsibilities (inspection)
 *   SyRD 2.1.9  A recommendation is presented within 60 s after availability is established (keyword path)
 *   SyRD 2.3.2  The recommendation shows the report time of the resource status it used
 *   SyRD 2.3.1  NC-1 (VV&T VR.5): model output lacking a required field is withheld, not treated as a flagged incident
 *   SyRD 2.3.1  NC-3 (VV&T VR.4): a Standard rating for a report of a cut (injury) is withheld
 *   SyRD 2.3.1  NC-5 (VV&T VR.4 analysis): the keyword fallback rates cold exposure and injury reports High
 *   SyRD 2.3.3  NC-2 (VV&T VR.5): an incident held for the coordinator gets no recommendation before the details
 */
'use strict';
var fs = require('fs');
var path = require('path');
var Routes = require('../rescutech-orchestrator/routes.js');
var Agent = require('../incident-structuring-agent/agent.js');

var results = [];
function check(id, name, fn) {
  try { fn(); results.push([id, name, true]); } catch (e) { results.push([id, name, false, e && e.message || e]); }
}
function ok(c, m) { if (!c) throw new Error(m); }

var CALL = { location: 'Fall Creek, Linn Street', transcript: 'Water rising in the basement, two adults, one has a leg injury', channel: 'voice' };

function toIncident(a, call) {
  var r = a.handle('POST', '/api/distress-reports', call || CALL);
  ok(r.status === 201 || r.status === 200, 'report not registered: ' + r.status);
  var inc = a.handle('POST', '/api/distress-reports/' + r.body.report.id + '/incident');
  ok(inc.status === 201, 'incident not structured: ' + inc.status);
  return inc.body;
}

check('SyRD 1.2.2', 'Stale team gets a Status Refresh Request, fresh teams do not', function () {
  var t = Date.parse('2026-12-01T12:00:00Z');
  var a = Routes.createApi({ clock: function () { return new Date(t); } });
  t += 11 * 60 * 1000;                                            // all start-up statuses are now 11 min old
  ok(a.handle('PUT', '/api/teams/RT-B/status', { available: true, zoneKey: 'collegetown', capabilities: ['medical'] }).status === 200,
     'push refused');
  var inc = toIncident(a);
  var s = a.handle('POST', '/api/incidents/' + inc.id + '/status-requests');
  ok(s.status === 202, 'status request ' + s.status);
  ok(s.body.staleTeamIds.indexOf('RT-B') === -1, 'fresh team RT-B was asked to refresh');
  ok(s.body.staleTeamIds.indexOf('RT-A') !== -1, 'stale team RT-A was not asked to refresh');
});

check('SyRD 2.1.2', 'Two mandatory report fields; missing either is refused', function () {
  var a = Routes.createApi();
  var r = a.handle('POST', '/api/distress-reports', { location: 'Collegetown', transcript: 'My neighbor fell on the ice' });
  ok(r.status === 201 || r.status === 200, 'two-field report refused: ' + r.status);
  ok(a.handle('POST', '/api/distress-reports', { location: 'Collegetown' }).status >= 400, 'report without description accepted');
  ok(a.handle('POST', '/api/distress-reports', { transcript: 'Help' }).status >= 400, 'report without location accepted');
});

check('SyRD 2.1.3', 'Three mandatory status fields; a partial push is flagged', function () {
  var a = Routes.createApi();
  ok(a.handle('PUT', '/api/teams/RT-A/status', { available: true, zoneKey: 'downtown', capabilities: ['snow-access'] }).status === 200,
     'three-field push refused');
  var team = a.handle('GET', '/api/teams').body.filter(function (x) { return x.id === 'RT-A'; })[0];
  ok(team.statusIncomplete === false, 'complete push flagged incomplete');
  a.handle('PUT', '/api/teams/RT-A/status', { available: true });
  team = a.handle('GET', '/api/teams').body.filter(function (x) { return x.id === 'RT-A'; })[0];
  ok(team.statusIncomplete === true, 'partial push not flagged');
});

check('SyRD 2.1.4', 'No matching team: Coordinator notified, no assignment proposed', function () {
  var a = Routes.createApi();
  ['RT-A', 'RT-B', 'RT-C', 'RT-D', 'RT-E'].forEach(function (id) {
    var t = a.handle('GET', '/api/teams').body.filter(function (x) { return x.id === id; })[0];
    a.handle('PUT', '/api/teams/' + id + '/status', { available: false, zoneKey: t.zoneKey, capabilities: t.capabilities });
  });
  var inc = toIncident(a);
  a.handle('POST', '/api/incidents/' + inc.id + '/status-requests');
  var rec = a.handle('POST', '/api/incidents/' + inc.id + '/recommendation');
  ok(rec.status === 201, 'recommendation status ' + rec.status);
  ok(rec.body.teamId === null, 'a team was proposed although none is available');
  ok(/Coordinator must assign manually/.test(rec.body.rationale.join(' ')), 'Coordinator not told to assign manually');
  var warn = a.handle('GET', '/api/log').body.filter(function (e) { return /no suitable team found/.test(e.text) && e.kind === 'warn'; });
  ok(warn.length === 1, 'no warning in the coordinator log');
  ok(a.handle('POST', '/api/recommendations/' + rec.body.id + '/approval', { by: 'Coordinator' }).status >= 400,
     'an empty recommendation could be approved');
});

check('SyRD 2.1.5', 'Delivery documentation covers intended use, limitations, responsibilities', function () {
  var readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8').toLowerCase();
  ['intended use', 'limitation', 'responsibilit'].forEach(function (w) { ok(readme.indexOf(w) !== -1, 'README lacks "' + w + '"'); });
});

check('SyRD 2.1.9', 'Recommendation presented within 60 s after availability is established', function () {
  var a = Routes.createApi();
  var inc = toIncident(a);
  a.handle('POST', '/api/incidents/' + inc.id + '/status-requests');
  var t0 = Date.now();
  var rec = a.handle('POST', '/api/incidents/' + inc.id + '/recommendation');
  var ms = Date.now() - t0;
  ok(rec.status === 201 && rec.body.teamId, 'no recommendation');
  ok(ms < 60000, 'took ' + ms + ' ms');
});

check('SyRD 2.3.2', 'Recommendation shows the report time of the status it used', function () {
  var a = Routes.createApi();
  var inc = toIncident(a);
  a.handle('POST', '/api/incidents/' + inc.id + '/status-requests');
  var rec = a.handle('POST', '/api/incidents/' + inc.id + '/recommendation').body;
  ok(/reported available at \d\d:\d\d/.test(rec.rationale[0]), 'report time not shown: ' + rec.rationale[0]);
  var used = rec.alternatives.filter(function (x) { return x.teamId === rec.teamId; })[0];
  ok(used && used.reportedAt, 'status report time not carried with the recommendation');
});


function agentReturning(output) {
  return Agent.createAgent({ apiKey: 'test-key', env: {}, fetch: function (url, o) {
    var b = JSON.parse(o.body);
    var input = b.tools[0].name === 'record_incident' ? output : { briefing: 'x' };
    return Promise.resolve({ status: 200, json: function () {
      return Promise.resolve({ content: [{ type: 'tool_use', name: b.tools[0].name, input: input }], usage: { input_tokens: 1, output_tokens: 1 } }); } });
  } });
}
var asyncChecks = [];
asyncChecks.push(function () {
  var out = { location: 'Fall Creek, Linn Street', assistanceNeeded: 'Car stuck', requiredCapabilities: ['snow-access'],
              urgency: 'Standard', peopleCount: 2, missing: [] };               // zoneKey left out
  var a = Routes.createApi({ agent: agentReturning(out) });
  var r = a.handle('POST', '/api/distress-reports', { location: 'Fall Creek, Linn Street', transcript: 'Our car is stuck, two of us.' }).body;
  return a.handleAsync('POST', '/api/distress-reports/' + r.report.id + '/incident').then(function (inc) {
    return ['SyRD 2.3.1', 'NC-1: output lacking a required field is withheld', inc.status === 422 && /zoneKey/.test(inc.body.error),
            'got ' + inc.status + ' ' + JSON.stringify(inc.body).slice(0, 120)];
  });
});
asyncChecks.push(function () {
  var t = 'Truck jackknifed across the road, the driver has a cut on his arm, he is the only one.';
  var out = { location: 'Route 13, mile marker 4', zoneKey: 'route 13', assistanceNeeded: 'Road blocked', requiredCapabilities: ['snow-access'],
              urgency: 'Standard', peopleCount: 1, missing: [] };          // the live output recorded in VR.4 (L20)
  var a = Routes.createApi({ agent: agentReturning(out) });
  var r = a.handle('POST', '/api/distress-reports', { location: 'Route 13, mile marker 4', transcript: t }).body;
  return a.handleAsync('POST', '/api/distress-reports/' + r.report.id + '/incident').then(function (inc) {
    return ['SyRD 2.3.1', 'NC-3: Standard rating for a reported cut is withheld', inc.status === 422 && inc.body.rule === 'TR.1',
            'got ' + inc.status];
  });
});
check('SyRD 2.3.1', 'NC-5: keyword fallback rates cold exposure and injury High', function () {
  var Stub = require('../incident-structuring-agent/agent.stub.js');
  ['my friend is shivering really badly', 'the driver has a cut on his arm', 'she is 89 years old and living alone',
   'my toddler has a high fever'].forEach(function (t) {
    ok(Stub.structure({ location: 'Fall Creek', description: t }).urgency === 'High', 'rated Standard: ' + t);
  });
});
check('SyRD 2.3.3', 'NC-2: held incident gets no recommendation before coordinator details', function () {
  var a = Routes.createApi();
  var inc = toIncident(a, { location: "somewhere on the hill, I'm not sure", transcript: 'I slipped and my leg is broken, I am alone.' });
  ok(!inc.zone, 'zone should be flagged');
  a.handle('POST', '/api/incidents/' + inc.id + '/status-requests');
  var rec = a.handle('POST', '/api/incidents/' + inc.id + '/recommendation');
  ok(rec.status === 409, 'recommendation not held: ' + rec.status);
  ok(a.handle('POST', '/api/incidents/' + inc.id + '/details', { zoneKey: 'collegetown', urgency: 'High', requiredCapabilities: ['medical'], by: 'Coordinator' }).status === 201, 'details refused');
  a.handle('POST', '/api/incidents/' + inc.id + '/status-requests');
  ok(a.handle('POST', '/api/incidents/' + inc.id + '/recommendation').status === 201, 'no recommendation after details');
});

Promise.all(asyncChecks.map(function (f) { return f().catch(function (e) { return ['async', 'error', false, e.message]; }); }))
  .then(function (rs) {
    rs.forEach(function (r) { results.push([r[0], r[1], r[2], r[3]]); });
    var failed = 0;
    results.forEach(function (r) {
      console.log((r[2] ? 'PASS  ' : 'FAIL  ') + r[0] + ' ' + r[1] + (r[2] ? '' : '\n      ' + r[3]));
      if (!r[2]) failed++;
    });
    console.log((results.length - failed) + ' passed, ' + failed + ' failed');
    process.exit(failed ? 1 : 0);
  });
