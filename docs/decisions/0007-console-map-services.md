# ADR 0007 — Coordinator console uses external map, geocoding and routing services

Date: 2026-12-01 · Status: **accepted (team decision, 2026-12-01): option 1, model the services** · Context: Implementation and Integration (Lab Manual Ch. 13)

## Divergence
Since PR #8 (2026-11-17) the console draws the incident and the teams on a map (Leaflet 1.9.4, Esri World Dark Gray
tiles), geocodes the caller's location text through the public Photon instance and draws a road route from the
recommended team through the public OSRM demo server. No model element describes these services:

- the asset diagram has no asset for map, geocoding or routing services;
- UC.1.11 Present Dispatch Recommendation and UC.1.20 Present Dispatch Status do not mention a map;
- `docs/traceability.md` said "no routing, maps" (corrected in this change).

## Why
The map gives the Coordinator location context when reviewing a recommendation (presentation of IO.5 and IO.9). It
changes no decision: the team is chosen by F.2.4's rules, not by the route.

## Consequences found in integration
- The caller's location text leaves the system to Photon (komoot). Photon's public instance is for "reasonable"
  volume with no guarantee; OSRM's demo server blocks heavy use; the Esri tile endpoint is a legacy service whose
  production terms were not confirmed.
- If tiles fail the console falls back to a schematic map (tested by demonstration); geocoding has a 6 s timeout.

## Options
1. Model it: add an external asset "Map and Routing Services" with an interface to S.1.4/S.1.5.4 and mention the
   map in UC.1.11/UC.1.20; replace Photon/OSRM with self-hosted or contracted services before a pilot.
2. Reduce it: keep the map, geocode only the zone centroid (no caller text leaves the system) and drop road routing.

## Decision
Option 1. The map services are added to the model as external asset **X.5 Map, Geocoding and Routing Services**
with conduit **C.12 Map Service Interface** to S.1, and UC.1.11 / UC.1.20 note the map. Before a pilot, Photon and
OSRM are to be replaced by self-hosted or contracted services and the Esri terms confirmed (I&I report, Section 4).

## Model entities updated (2026-12-01)
X.5 and C.12 created; UC.1.11 and UC.1.20 descriptions annotated; U.0 I² view now shows C.12.
