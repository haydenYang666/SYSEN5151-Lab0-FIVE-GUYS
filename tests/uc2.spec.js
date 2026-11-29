/*
 * UC.2 Coordinator Completes an Incident the AI Could Not Structure. Run: node tests/uc2.spec.js
 * No network and no API key are needed (keyword stub, and a mocked Anthropic API for U.2).
 *   U.1  A call with an approximate location is structured with the zone flagged, the coordinator enters the
 *        area, urgency and need, and the call runs on to an acknowledged dispatch (the stub path)
 *   U.2  A TR.1 mismatch (Claude says Dryden for a Fall Creek caller) is withheld; the coordinator's details
 *        release it and the recommendation is made from those details, not from the model's
 *   U.3  Incomplete coordinator details are refused and the incident stays on hold
 *   U.4  A complete incident cannot be overwritten through the coordinator route (409)
 */
'use strict';
var Routes = require('../rescutech-orchestrator/routes.js');
var Agent = require('../incident-structuring-agent/agent.js');

var results = [];
function check(id, name, fn) {
  return Promise.resolve().then(fn).then(function () { results.push([id, name, true]); },
    function (e) { results.push([id, name, false, e && e.message || e]); });
}
function ok(c, m) { if (!c) throw new Error(m); }

var UNCLEAR = { location: "somewhere on the hill, I'm not sure", transcript: "I slipped and I think my leg is broken, I'm alone and it is getting dark.", channel: 'voice' };
var DETAILS = { zoneKey: 'collegetown', urgency: 'High', requiredCapabilities: ['medical'], peopleCount: 1, by: 'Coordinator on duty' };

function finishDispatch(a, incId) {
  ok(a.handle('POST', '/api/incidents/' + incId + '/status-requests').status === 202, 'status request failed');
  var rec = a.handle('POST', '/api/incidents/' + incId + '/recommendation');
  ok(rec.status === 201 && rec.body.teamId, 'no recommendation: ' + JSON.stringify(rec.body));
  ok(a.handle('POST', '/api/recommendations/' + rec.body.id + '/approval', { by: 'Coordinator on duty' }).status === 201, 'approval failed');
  var order = a.handle('POST', '/api/recommendations/' + rec.body.id + '/dispatch-order');
  ok(order.status === 201, 'order failed');
  var ack = a.handle('POST', '/api/dispatch-orders/' + order.body.id + '/acknowledgment', { teamId: order.body.teamId });
  ok(ack.status === 200 || ack.status === 201, 'ack failed ' + ack.status);
  return { rec: rec.body, order: order.body };
}

Promise.resolve()
  .then(function () { return check('U.1', 'Approximate location: coordinator completes the incident and the dispatch finishes', function () {
    var a = Routes.createApi();
    var r = a.handle('POST', '/api/distress-reports', UNCLEAR).body;
    var inc = a.handle('POST', '/api/distress-reports/' + r.report.id + '/incident');
    ok(inc.status === 201 && !inc.body.zone && inc.body.missing.some(function (m) { return /zone/.test(m); }), 'zone not flagged');
    var done = a.handle('POST', '/api/incidents/' + inc.body.id + '/details', DETAILS);
    ok(done.status === 201 && done.body.zone.name === 'Collegetown' && done.body.urgency === 'High', 'details not applied ' + JSON.stringify(done.body));
    ok(/Coordinator/.test(done.body.source), 'source not the coordinator');
    var out = finishDispatch(a, inc.body.id);
    ok(out.order.location === UNCLEAR.location, 'order lost the caller\'s own words for the location');
    var log = a.workflow().state.log.map(function (e) { return e.uc; });
    ok(log.indexOf('UC.2.4') !== -1 && log.indexOf('UC.2.5') !== -1, 'UC.2 steps not logged');
  }); })
  .then(function () { return check('U.2', 'TR.1 mismatch: coordinator details release the incident', function () {
    var fetch = function (url, o) {
      var b = JSON.parse(o.body);
      var input = b.tools[0].name === 'record_incident'
        ? { location: 'Fall Creek, Linn Street', zoneKey: 'dryden', assistanceNeeded: 'Car stuck in snow', requiredCapabilities: ['snow-access'], urgency: 'High', peopleCount: 2, missing: [] }
        : { briefing: JSON.parse(b.messages[0].content).recommendedTeam + ' is available. The coordinator decides.' };
      return Promise.resolve({ status: 200, json: function () { return Promise.resolve({ content: [{ type: 'tool_use', name: b.tools[0].name, input: input }], usage: { input_tokens: 1, output_tokens: 1 } }); } });
    };
    var a = Routes.createApi({ agent: Agent.createAgent({ apiKey: 'test-key', fetch: fetch, env: {} }) });
    var r = a.handle('POST', '/api/distress-reports', { location: 'Fall Creek, Linn Street', transcript: 'Our car is stuck, two of us.', channel: 'voice' }).body;
    return a.handleAsync('POST', '/api/distress-reports/' + r.report.id + '/incident').then(function (inc) {
      ok(inc.status === 422 && inc.body.rule === 'TR.1' && inc.body.incidentId, 'expected a withheld incident with its id');
      var id = inc.body.incidentId;
      var held = a.workflow().state.incidents[id];
      ok(held.location === 'Fall Creek, Linn Street' && /stuck/.test(held.description), 'caller\'s words not kept for the coordinator');
      var done = a.handle('POST', '/api/incidents/' + id + '/details', { zoneKey: 'fall creek', urgency: 'High', requiredCapabilities: ['snow-access'], by: 'Coordinator on duty' });
      ok(done.status === 201 && done.body.zone.name === 'Fall Creek', 'details not applied');
      a.handle('POST', '/api/incidents/' + id + '/status-requests');
      return a.handleAsync('POST', '/api/incidents/' + id + '/recommendation');
    }).then(function (rec) {
      ok(rec.status === 201 && rec.body.teamId, 'no recommendation after the coordinator\'s details');
      ok(rec.body.rationale.join(' ').indexOf('Fall Creek') !== -1, 'recommendation not based on the coordinator\'s zone: ' + rec.body.rationale.join(' '));
    });
  }); })
  .then(function () { return check('U.3', 'Incomplete coordinator details are refused', function () {
    var a = Routes.createApi();
    var r = a.handle('POST', '/api/distress-reports', UNCLEAR).body;
    var inc = a.handle('POST', '/api/distress-reports/' + r.report.id + '/incident').body;
    var noZone = a.handle('POST', '/api/incidents/' + inc.id + '/details', { urgency: 'High', requiredCapabilities: ['medical'] });
    var badUrgency = a.handle('POST', '/api/incidents/' + inc.id + '/details', { zoneKey: 'downtown', urgency: 'Maybe', requiredCapabilities: ['medical'] });
    var noNeed = a.handle('POST', '/api/incidents/' + inc.id + '/details', { zoneKey: 'downtown', urgency: 'High', requiredCapabilities: [] });
    ok(noZone.status === 422 && badUrgency.status === 422 && noNeed.status === 422, 'expected 422s: ' + [noZone.status, badUrgency.status, noNeed.status]);
    ok(!a.workflow().state.incidents[inc.id].zone, 'incident changed by refused details');
  }); })
  .then(function () { return check('U.4', 'A complete incident cannot be overwritten', function () {
    var a = Routes.createApi();
    var r = a.handle('POST', '/api/distress-reports', { location: '412 Fall Creek Dr, Fall Creek, Ithaca', transcript: 'Our car is stuck, two adults, one may have hypothermia.', channel: 'voice' }).body;
    var inc = a.handle('POST', '/api/distress-reports/' + r.report.id + '/incident').body;
    var res = a.handle('POST', '/api/incidents/' + inc.id + '/details', DETAILS);
    ok(res.status === 409, 'expected 409, got ' + res.status);
  }); })
  .then(function () {
    results.forEach(function (r) { console.log((r[2] ? 'PASS  ' : 'FAIL  ') + r[0] + ' ' + r[1] + (r[2] ? '' : '\n      ' + r[3])); });
    var failed = results.filter(function (r) { return !r[2]; }).length;
    console.log('\n' + (results.length - failed) + ' passed, ' + failed + ' failed');
    process.exit(failed ? 1 : 0);
  });
