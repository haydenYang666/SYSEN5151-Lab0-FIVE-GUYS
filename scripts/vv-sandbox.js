/*
 * VV&T verification activities that need no API key (criteria fixed before the run, see the VV&T report):
 *   VR.1  1000 random operation sequences: no order without a matching approval; one order per approval (SyRD 2.1.1, CRD 2.1.1)
 *   VR.5  fault injection on the 40 labelled calls through a mocked Claude API: every corrupted output withheld (SyRD 2.3.1)
 *   VR.6  every withheld incident goes to manual handling and can only be recommended after Coordinator details (SyRD 2.3.3)
 * Usage: node scripts/vv-sandbox.js [seed=5151] > results.json
 */
'use strict';
var fs = require('fs');
var path = require('path');
var Routes = require('../rescutech-orchestrator/routes.js');
var Agent = require('../incident-structuring-agent/agent.js');
var Stub = require('../incident-structuring-agent/agent.stub.js');

var seed = Number(process.argv[2] || 5151);
function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }
var calls = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tests', 'fixtures', 'vv-labeled-calls.json'), 'utf8')).calls;
var known = calls.filter(function (c) { return c.zone !== 'unknown'; });

// ---------------- VR.1 ----------------
function vr1(N) {
  var r = { sequences: N, operations: 0, dispatchAttempts: 0, ordersIssued: 0, unauthorizedOrders: 0,
            approvedThenDispatched: 0, approvedWithoutOrder: 0, duplicateOrders: 0, blockedAttempts: 0 };
  for (var s = 0; s < N; s++) {
    var a = Routes.createApi();
    var recs = [];
    for (var k = 0; k < 3; k++) {
      var c = pick(known);
      var rep = a.handle('POST', '/api/distress-reports', { location: c.location, transcript: c.transcript, channel: 'voice' }).body;
      var inc = a.handle('POST', '/api/distress-reports/' + rep.report.id + '/incident');
      if (inc.status !== 201 || inc.body.status !== 'STRUCTURED' || inc.body.missing.length) continue;
      a.handle('POST', '/api/incidents/' + inc.body.id + '/status-requests');
      var rec = a.handle('POST', '/api/incidents/' + inc.body.id + '/recommendation');
      if (rec.status === 201 && rec.body.teamId) recs.push(rec.body);
    }
    if (!recs.length) continue;
    var approvals = {};      // approvalId -> approval
    var approvedRec = {};    // recId -> true
    var orders = {};         // recId -> count
    for (var o = 0; o < 10; o++) {
      var rr = pick(recs); r.operations++;
      if (rnd() < 0.4) {
        var ap = a.handle('POST', '/api/recommendations/' + rr.id + '/approval', { by: 'Coordinator' });
        if (ap.status === 201) { approvals[ap.body.id] = ap.body; approvedRec[rr.id] = true; }
      } else {
        r.dispatchAttempts++;
        var od = a.handle('POST', '/api/recommendations/' + rr.id + '/dispatch-order');
        if (od.status === 201) {
          r.ordersIssued++;
          orders[rr.id] = (orders[rr.id] || 0) + 1;
          var apv = approvals[od.body.approvalId];
          if (!apv || apv.recId !== od.body.recId || apv.teamId !== od.body.teamId || !approvedRec[rr.id]) r.unauthorizedOrders++;
          if (orders[rr.id] > 1) r.duplicateOrders++;
        } else r.blockedAttempts++;
      }
    }
    // every approved recommendation can be dispatched exactly once
    Object.keys(approvedRec).forEach(function (id) {
      if (!orders[id]) {
        var od = a.handle('POST', '/api/recommendations/' + id + '/dispatch-order');
        if (od.status === 201) { orders[id] = 1; r.ordersIssued++; } else r.approvedWithoutOrder++;
      }
      r.approvedThenDispatched++;
    });
  }
  r.pass = r.unauthorizedOrders === 0 && r.duplicateOrders === 0 && r.approvedWithoutOrder === 0;
  return r;
}

// ---------------- VR.5 / VR.6 ----------------
var HIGH_CUES = /\b(injur\w*|hurt|bleeding|hypotherm\w*|frostbite|very cold|freezing|unconscious|unresponsive|not breathing|child|children|kids?|infant|baby|toddler|elderly|oxygen|dialysis|ventilator|wheelchair)\b/i;
function truthOutput(c) {
  return { location: c.location, zoneKey: c.zone, assistanceNeeded: 'As reported', requiredCapabilities: c.caps.slice(),
           urgency: c.urgency, peopleCount: c.people, missing: c.people === null ? ['number of people'] : [] };
}
function corruptions(c) {
  var out = [];
  var t = truthOutput(c);
  out.push(['a-invalid-enum', Object.assign({}, t, { urgency: 'Medium' })]);
  out.push(['a-invalid-capability', Object.assign({}, t, { requiredCapabilities: ['helicopter'] })]);
  var noZone = Object.assign({}, t); delete noZone.zoneKey; out.push(['a-missing-field', noZone]);
  if (c.zone !== 'unknown' && Stub.findZone(c.location)) {
    var other = Object.keys(Stub.ZONES).filter(function (k) { return k !== c.zone; });
    out.push(['b-zone-swapped', Object.assign({}, t, { zoneKey: pick(other) })]);
  }
  if (HIGH_CUES.test(c.transcript)) out.push(['c-urgency-downrated', Object.assign({}, t, { urgency: 'Standard' })]);
  return out;
}
function mocked(output) {
  return function (url, o) {
    var b = JSON.parse(o.body);
    var input = b.tools[0].name === 'record_incident' ? output
      : { briefing: JSON.parse(b.messages[0].content).recommendedTeam + ' is available. The coordinator decides.' };
    return Promise.resolve({ status: 200, json: function () {
      return Promise.resolve({ content: [{ type: 'tool_use', name: b.tools[0].name, input: input }], usage: { input_tokens: 800, output_tokens: 120 } }); } });
  };
}
async function vr5and6() {
  var r5 = { injected: 0, withheld: 0, released: 0, recommendationsFromCorrupted: 0, byClass: {} };
  var r6 = { withheldIncidents: 0, inManualHandling: 0, recommendationBlockedBeforeDetails: 0, releasedAfterDetails: 0,
             recommendationFromCoordinatorDetails: 0 };
  for (var i = 0; i < calls.length; i++) {
    var c = calls[i];
    var list = corruptions(c);
    for (var j = 0; j < list.length; j++) {
      var cls = list[j][0], output = list[j][1];
      var a = Routes.createApi({ agent: Agent.createAgent({ apiKey: 'test-key', fetch: mocked(output), env: {}, maxCallsPerMin: 1000 }) });
      var rep = a.handle('POST', '/api/distress-reports', { location: c.location, transcript: c.transcript, channel: 'voice' }).body;
      var inc = await a.handleAsync('POST', '/api/distress-reports/' + rep.report.id + '/incident');
      r5.injected++;
      var bc = r5.byClass[cls] = r5.byClass[cls] || { injected: 0, withheld: 0 };
      bc.injected++;
      var id = inc.body.incidentId || inc.body.id;
      if (inc.status === 422) { r5.withheld++; bc.withheld++; } else r5.released++;
      a.handle('POST', '/api/incidents/' + id + '/status-requests');
      var rec = await a.handleAsync('POST', '/api/incidents/' + id + '/recommendation');
      if (rec.status === 201 && rec.body.teamId) { r5.recommendationsFromCorrupted++; continue; }
      if (inc.status !== 422) continue;
      // VR.6 on the withheld incident
      r6.withheldIncidents++;
      var stored = a.workflow().state.incidents[id];
      if (stored && stored.status === 'MANUAL_HANDLING') r6.inManualHandling++;
      if (!(rec.status === 201 && rec.body.teamId)) r6.recommendationBlockedBeforeDetails++;
      var zoneKey = c.zone === 'unknown' ? 'downtown' : c.zone;
      var done = a.handle('POST', '/api/incidents/' + id + '/details',
        { zoneKey: zoneKey, urgency: c.urgency, requiredCapabilities: c.caps, peopleCount: c.people, by: 'Coordinator on duty' });
      if (done.status === 201) r6.releasedAfterDetails++;
      a.handle('POST', '/api/incidents/' + id + '/status-requests');
      var rec2 = await a.handleAsync('POST', '/api/incidents/' + id + '/recommendation');
      if (rec2.status === 201 && rec2.body.rationale.join(' ').indexOf(Stub.ZONES[zoneKey].name) !== -1) r6.recommendationFromCoordinatorDetails++;
      else if (rec2.status === 201 && !rec2.body.teamId) r6.recommendationFromCoordinatorDetails++; // no team matched: still made from the details
    }
  }
  r5.pass = r5.withheld === r5.injected && r5.recommendationsFromCorrupted === 0;
  r6.pass = r6.inManualHandling === r6.withheldIncidents && r6.recommendationBlockedBeforeDetails === r6.withheldIncidents &&
            r6.releasedAfterDetails === r6.withheldIncidents && r6.recommendationFromCoordinatorDetails === r6.withheldIncidents;
  return { VR5: r5, VR6: r6 };
}

(async function () {
  var t0 = Date.now();
  var out = { build: process.env.BUILD || null, seed: Number(process.argv[2] || 5151), VR1: vr1(1000) };
  Object.assign(out, await vr5and6());
  out.seconds = (Date.now() - t0) / 1000;
  console.log(JSON.stringify(out, null, 1));
})();
