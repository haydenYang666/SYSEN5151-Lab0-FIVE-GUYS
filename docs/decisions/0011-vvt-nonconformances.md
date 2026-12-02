# ADR 0011 — Non-conformances found in verification (VV&T, Lab Manual Ch. 14)

Date: 2026-12-01 (updated 2026-12-02) · Status: NC-1–NC-3 and NC-5 fixed and re-verified; NC-4 **waiver approved for the class demonstration only**; NC-6 model corrected and re-verified (ADR 0012)

Success criteria were fixed before the runs (VV&T report, Section 3). Evidence is in `measurements/vv-*`.

| NC | Found by | Non-conformance | Disposition | Re-verification |
|---|---|---|---|---|
| NC-1 | VR.5 fault injection | A Claude output without the required `zoneKey` passed the schema check as a flagged incident (37 of 40 injected outputs released) | **Fixed**: `agent.js` rejects output lacking any field the tool schema requires (SyRD 2.3.1) | VR.5 re-run 174/174 withheld; check "SyRD 2.3.1 NC-1" |
| NC-2 | VR.5 / VR.6 | An incident held for the coordinator (no area or no assistance type, UC.2.3) could still get a recommendation through the API; only the console stopped it | **Fixed**: `workflow.js` refuses a recommendation (409) while F.2.2 says the incident needs the coordinator (SyRD 2.3.3) | check "SyRD 2.3.3 NC-2"; VR.6 re-run 174/174 |
| NC-3 | VR.4 live Claude | "the driver has a cut on his arm" was rated Standard by Claude and released (3 of 3 repetitions); the TR.1 cue list had no "cut" | **Fixed**: injury words added to the TR.1 cue list in F.2.2 (cut, wound, broken, fracture, pain, fainted, collapsed, pregnant) | replay of the 120 recorded outputs: 0 under-rated released (was 3); check "SyRD 2.3.1 NC-3" |
| NC-4 | VR.4 live Claude | Urgency accuracy 80/92 = 87.0 % after the fix (criterion ≥ 90 %). All 12 errors are over-ratings (flooding without injury rated High); 0 under-ratings | **Waiver, use as is for the class demonstration only** (approved by Hayden Yang for the team, 2026-12-02). The criterion is **not** changed and VR.4 (iii) stays **failed**. Accepted risk: over-rating sends a unit sooner and adds Coordinator workload; it never hides an injury. Corrective action CA-4 before any operational use: refine the structuring prompt and the TR.1 cues for flooding-without-injury calls, then re-run VR.4 on a new, independently labelled call set | open (CA-4) |
| NC-6 | VR.8 M&S | UC.1 95th percentile 4.83 min > UC.4 mean 4.59 min | **Rework of the model** (ADR 0012): the model made the team's acknowledgment wait for its status push, which the as-built system does not do. Both runs are reported | VR.8 re-run on the corrected model: p95 ≈ 4.52 min, met |
| NC-5 | VR.4 analysis (baseline comparison) | The keyword fallback, used when the agent is unavailable or rate-limited, rated 20 of the 40 labelled calls Standard although they are High, and its output is not cross-checked by the TR.1 guardrail | **Fixed**: the fallback's urgency cues now cover the TR.1 cue list plus cold-exposure and age words | stub on the 40 calls: 1 under-rating (was 20), 4 over-ratings from negated mentions; check "SyRD 2.3.1 NC-5". Caveat: the same 40 labels informed the cue list, so this is not an independent test |

Side effect of NC-3 accepted: "collapsed" in "snow collapsed part of our porch roof" now withholds that call (L16) for the coordinator — a conservative false alarm.
