/*
 * F.2.2 Structure Incident Information (first-level function of F.2, Innoslate project 584).
 *   Inputs : IO.10 Registered Report (internal, from F.2.1)
 *   Outputs: IO.11 Incident Resource Needs (to F.2.3); IO.12 Structured Incident (to F.2.4)
 *   Satisfies: 2.3.1, 2.3.3   UC.1 step: UC.1.6   Mitigates: TR.1 (docs/risks.md)
 *   UC.2 (Coordinator Completes an Incident the AI Could Not Structure): UC.2.4 Manual Incident Details in from the
 *   Emergency Coordinator (external input), UC.2.5 Validate and Register Manual Incident; IO.11 and IO.12 out as in UC.1.
 * Contract operation (contracts/api-v1.yaml): structureIncident(RegisteredReport) -> 201 StructuringResult | 422 Error
 * Mechanism S.1.2: the Claude agent (incident-structuring-agent/agent.js) when the server has an API key, otherwise the
 * keyword stub. The agent runs before this call (it is asynchronous) and its output is validated here exactly like the stub's.
 */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var Structurer = node ? require('../../incident-structuring-agent/agent.stub.js') : root.IncidentStructurerStub;

  var CAPABILITIES = ['snow-access', 'medical', 'water-rescue'];

  // Schema check on the structurer's (future language-model) output — 2.3.1 / 2.3.3, SPEC.md §3.
  function invalidReason(s) {
    if (!s || typeof s !== 'object') return 'no structured output';
    if (!Array.isArray(s.requiredCapabilities)) return 'requiredCapabilities is not a list';
    var bad = s.requiredCapabilities.filter(function (c) { return CAPABILITIES.indexOf(c) === -1; });
    if (bad.length) return 'unknown capability ' + bad.join(', ');
    if (s.urgency !== 'High' && s.urgency !== 'Standard') return 'urgency is not High or Standard';
    if (!Array.isArray(s.missing)) return 'missing is not a list';
    return null;
  }

  // TR.1 guardrail: Claude output can pass the schema and still be wrong. Two cross-checks against the caller's
  // own words; on a mismatch the incident goes to manual handling (same path as invalid output, 2.3.3).
  // Only applied to agent output: the keyword stub derives zone and urgency from this same text.
  // The cues follow the agent's own definition of High urgency (agent.js STRUCTURE_TOOL). A negated mention
  // ("no one is injured") also matches; that errs on the side of a human looking at the call.
  // NC-3 (VV&T VR.4, 2026-12-01): a released "Standard" incident for "the driver has a cut on his arm"; injury words that
  // were missing from the list are added (cut, wound, broken, fracture, pain, fainted, collapsed, pregnant).
  var HIGH_CUES = /\b(injur\w*|hurt|bleeding|cut|cuts|wound\w*|broken|fractur\w*|pain|pains|fainted|collapsed|pregnan\w*|hypotherm\w*|frostbite|very cold|freezing|unconscious|unresponsive|not breathing|child|children|kids?|infant|baby|toddler|elderly|oxygen|dialysis|ventilator|wheelchair)\b/i;

  function inconsistencyReason(s, report) {
    var stated = Structurer.findZone(report.location);
    if (stated && s.zone && s.zone.name !== stated.name) {
      return 'zone ' + s.zone.name + ' does not match the stated location (' + stated.name + ')';
    }
    var cue = (report.description || '').match(HIGH_CUES);
    if (cue && s.urgency !== 'High') {
      return 'urgency ' + s.urgency + ' but the report mentions "' + cue[0] + '"';
    }
    return null;
  }

  function create(ctx) {
    var incidents = {};

    // Contract: structureIncident — IO.10 in; IO.11 and IO.12 out
    // agentOutput (optional): what the Claude agent returned for this report; { invalid: reason } if the call failed.
    function structureIncident(registeredReport, agentOutput) {
      var structured = agentOutput || Structurer.structure({ location: registeredReport.location, description: registeredReport.description });
      var id = ctx.nextId('I');
      var reason = structured && structured.invalid ? structured.invalid : invalidReason(structured);
      var mismatch = !reason && agentOutput ? inconsistencyReason(structured, registeredReport) : null;
      if (mismatch) {
        incidents[id] = manualRecord(id, registeredReport, 'model output inconsistent with report');
        ctx.log('UC.1.6', 'RescuTech', 'Incident ' + id + ' needs manual handling: ' + mismatch + '.', ['TR.1', '2.3.3'], 'warn');
        return { status: 422, body: { error: 'Model output inconsistent with report: ' + mismatch, rule: 'TR.1', incidentId: id } };
      }
      if (reason) {
        incidents[id] = manualRecord(id, registeredReport, 'model output invalid');
        ctx.log('UC.1.6', 'RescuTech', 'Incident ' + id + ' needs manual handling: model output invalid (' + reason + ').', ['2.3.1', '2.3.3'], 'warn');
        return { status: 422, body: { error: 'Model output invalid: ' + reason, rule: '2.3.1', incidentId: id } };
      }
      var incident = Object.assign({ id: id, reportId: registeredReport.reportId, status: 'STRUCTURED' }, structured);
      incidents[id] = incident;
      ctx.log('UC.1.5', 'RescuTech', 'Incident resource needs for ' + id + ' sent to resource status.', ['SR.10']);
      var missingNote = incident.missing.length ? ' Missing fields flagged: ' + incident.missing.join(', ') + '.' : '';
      ctx.log('UC.1.6', 'RescuTech', 'Incident ' + id + ' structured from ' + registeredReport.reportId + (agentOutput ? ' [' + (structured.source || 'agent') + '].' : ' [stub].') + missingNote,
              ['SR.3', 'N.3'], incident.missing.length ? 'warn' : 'ok');
      return flows(incident);
    }

    // A withheld incident keeps the caller's words so the coordinator can work from them (UC.2.3).
    function manualRecord(id, report, why) {
      return { id: id, reportId: report.reportId, status: 'MANUAL_HANDLING', location: report.location, description: report.description,
               zone: null, assistanceNeeded: null, requiredCapabilities: [], urgency: null, peopleCount: null, missing: [why] };
    }

    // UC.2 applies when the incident cannot be recommended on: withheld, no zone, or no assistance type.
    function needsCoordinator(inc) {
      return !!inc && (inc.status === 'MANUAL_HANDLING' || (inc.status === 'STRUCTURED' && (!inc.zone || !inc.requiredCapabilities.length)));
    }

    // UC.2.4 -> UC.2.5: the coordinator's details are validated like model output, then IO.11 and IO.12 go out as in UC.1.
    // details: { zoneKey, urgency, requiredCapabilities[], peopleCount?, by }
    function completeIncident(incidentId, details) {
      var inc = incidents[incidentId];
      if (!inc) return { status: 404, body: { error: 'Unknown incident ' + incidentId } };
      if (!needsCoordinator(inc)) return { status: 409, body: { error: 'Incident ' + incidentId + ' does not need coordinator details.', rule: 'UC.2' } };
      details = details || {};
      var zone = Structurer.ZONES[details.zoneKey];
      var caps = Array.isArray(details.requiredCapabilities) ? details.requiredCapabilities : [];
      var proposed = { zone: zone || null, requiredCapabilities: caps, urgency: details.urgency, missing: [] };
      var reason = !zone ? 'choose the area of the incident' : !caps.length ? 'choose at least one assistance type' : invalidReason(proposed);
      if (reason) {
        ctx.log('UC.2.5', 'RescuTech', 'Coordinator details for ' + incidentId + ' not accepted: ' + reason + '.', ['2.3.1'], 'warn');
        return { status: 422, body: { error: 'Details not accepted: ' + reason, rule: '2.3.1' } };
      }
      var people = details.peopleCount === undefined || details.peopleCount === null || details.peopleCount === '' ? inc.peopleCount : +details.peopleCount;
      var labels = { 'snow-access': 'Access through snow and evacuation', 'medical': 'Medical care on scene', 'water-rescue': 'Water rescue' };
      Object.assign(inc, {
        status: 'STRUCTURED', zone: zone, requiredCapabilities: caps.slice(), urgency: details.urgency,
        assistanceNeeded: caps.map(function (c) { return labels[c]; }).join('; '),
        peopleCount: isFinite(people) ? people : null, missing: isFinite(people) ? [] : ['number of people'],
        source: 'Emergency Coordinator (' + (details.by || 'on duty') + ')'
      });
      ctx.log('UC.2.4', 'Coordinator', 'Coordinator entered details for ' + incidentId + ': ' + zone.name + ', ' + details.urgency + ' urgency, ' + inc.assistanceNeeded + '.', ['SR.3', 'N.5']);
      ctx.log('UC.2.5', 'RescuTech', 'Incident ' + incidentId + ' validated and registered from the coordinator\'s details.', ['SR.3', '2.3.3']);
      return flows(inc);
    }

    function flows(incident) {
      var id = incident.id;
      return {
        status: 201,
        body: {
          structuredIncident: {                                   // IO.12
            incidentId: id, reportId: incident.reportId, location: incident.location, zone: incident.zone,
            assistanceNeeded: incident.assistanceNeeded, requiredCapabilities: incident.requiredCapabilities.slice(),
            urgency: incident.urgency, peopleCount: incident.peopleCount, missing: incident.missing.slice()
          },
          incidentResourceNeeds: {                                // IO.11
            incidentId: id, zone: incident.zone, requiredCapabilities: incident.requiredCapabilities.slice()
          }
        }
      };
    }

    return { incidents: incidents, structureIncident: structureIncident, completeIncident: completeIncident, needsCoordinator: needsCoordinator };
  }

  var api = { id: 'F.2.2', create: create };
  if (node) module.exports = api;
  else root.RescuTechF22 = api;
})(this);
