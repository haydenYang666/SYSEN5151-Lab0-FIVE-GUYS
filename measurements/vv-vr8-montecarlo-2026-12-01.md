# VR.8 Monte Carlo (Innoslate project 584, 1000 iterations each)

| Run | Model | Mean | SD | 95 % CI of mean | Histogram (min) | p95 (interpolated) |
|---|---|---|---|---|---|---|
| 1 | UC.1 baseline (UC.1.8 before UC.1.18) | 3.44 min | 42.13 s | 3.40–3.48 | <2.50: 72; 2.50–3.33: 403; 3.33–4.17: 367; 4.17–5.00: 136; 5.00–5.83: 19; 5.83–6.67: 2; 6.67–7.50: 1 | ≈ 4.83 min |
| — | UC.4 conventional 911 CAD | 4.59 min | 38.30 s | 4.55–4.63 | <3.33: 17; 3.33–4.17: 244; 4.17–5.00: 485; 5.00–5.83: 228; 5.83–6.67: 24; 6.67–7.50: 2 | — |
| 2 | UC.1 as-built (ADR 0012) | 3.30 min | 37.20 s | 3.26–3.34 | <2.50: 95; 2.50–3.33: 457; 3.33–4.17: 364; 4.17–5.00: 80; 5.00–6.67: 4 | ≈ 4.52 min |

Criterion (fixed before Run 1): mean UC.1 < mean UC.4 with non-overlapping CIs, and UC.1 p95 ≤ UC.4 mean.
Run 1 fails clause 2 (NC-6); Run 2 meets both clauses. CI = mean ± 1.96·SD/√1000.
