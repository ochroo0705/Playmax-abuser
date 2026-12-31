# Progress

## 2026-12-31 — Offline prototype

**Current milestone** — Offline payment previews and simulated save outcomes work. No live accounts are connected.

| Area | Completed | Remaining |
| --- | --- | --- |
| Input | Saved HTML parser and isolated Chrome statement demo | Validate actual detail layout, loading behavior, pagination and refresh |
| Account scope | Exact header check and mock account identity checks | Independently verify a stable account identifier before live use |
| Reconciliation | Numeric ID rules, 1:1 conversion, repeated-payment and conflict handling | Confirm message variants, fractional amounts and bank reference uniqueness |
| Persistence | SQLite demo registry with rollback and restart tests | Durable production storage, recovery workflow and backups |
| Registration | Simulated success, rejection and uncertain outcomes | Authorized test environment, submission tracking and independent confirmation |
| Dashboard | Local start, pause, interval bounds, masked IDs and review statuses | Manual review resolution and operational monitoring |

**Verification** — Node.js 24 on Windows with Chrome. The full test run passed 14 tests including nested browser cases. The private statement was checked separately and is excluded from this repository.

### Next milestone

1. Validate the reader against an authorized, read-only test statement. Verify account binding, missing references, pagination, expired sessions and duplicate rows.
2. Agree on a historical cutoff and reconcile existing manual credits before any backfill.
3. Test durable pending records and crash recovery with simulated submissions. Require separate approval before any real registration.

### Updating this log

Append a dated entry for each milestone with changed behavior, tests run, limitations and the next decision. Keep examples synthetic and omit account names, references and customer data.
