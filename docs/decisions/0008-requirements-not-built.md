# ADR 0008 — Requirements not built in the integrated build

Date: 2026-12-01 · Status: accepted (open items) · Context: Implementation and Integration (Lab Manual Ch. 13)

| Requirement | Statement (short) | State in build | Why |
|---|---|---|---|
| SyRD 2.1.7 | 99.5 % intake availability during a declared event | Not verified; the demo runs on a free Render instance that sleeps | Needs an operational deployment |
| SyRD 2.1.8 | Answer a call within 5 s, register within 5 s | Registration measured (< 1 ms server time); telephony not built | Telephony out of scope (ADR 0006) |
| SyRD 2.2.2 / CRD 2.2.2 | Queue reports and acknowledgments during network loss | Caller page keeps an audio recording offline; typed reports and acknowledgments are not queued | Not in the demo scope |
| SyRD 2.4.3 / CRD 2.4.3 | Reject approvals from unauthenticated coordinators | No accounts | Not in the demo scope |
| SyRD 2.4.4 / CRD 2.4.4 | Retain records 12 months (CRD: 365 days) | In-memory only; restart clears | Not in the demo scope |

## Stale model entities
TC.CRD.2.2.2, TC.CRD.2.4.3 and TC.CRD.2.4.4 have no result. SyRD 2.1.7, 2.1.8, 2.2.2, 2.4.3 and 2.4.4 have no
TC.SYS test case in Innoslate yet. The requirements stay in SyRD.1 and the CRD; they are not removed.
