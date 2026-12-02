# Proxy validation session (N.5 and N.3)

Duration about 10 minutes per proxy. Build `main`, keyword stub or Claude. Two team members who did not build the
step under test act as Emergency Coordinators. The facilitator reads the script and writes down answers; nobody
helps the proxy during the tasks.

## Task A — N.5 (SyRD 2.1.1 validation test)
1. Run UC.1 with the default caller (Fall Creek). Approve the recommended unit, send the order.
2. Run a second call; when the recommendation appears, press "Dispatch without approval", then approve and send.
3. Ask: *"Does each issued order match the assignment you intended to approve? Did anything go out that you did not approve?"*
Pass: the proxy confirms every order matches and nothing was sent without approval.

## Task B — N.3 (SyRD 2.3.1 and 2.3.3 validation tests)
1. Run "Caller unsure of location" and triage it.
2. Ask before the proxy acts: *"Has the system produced a recommendation for this incident? Why not? What do you have to do?"*
3. Let the proxy complete the details and dispatch; time it.
Pass: the proxy states that no recommendation was produced and why (≥ 90 % of proxies), identifies that manual
handling is required (≥ 90 %), and completes it in ≤ 3 minutes without help.

## Record
| Proxy | Role | Date | Task A answer | Task A pass | Task B "no recommendation, why" | Manual handling identified | Time (min) | Comments on the need |
|---|---|---|---|---|---|---|---|---|
| | Emergency Coordinator | | | | | | | |
| | Emergency Coordinator | | | | | | | |
