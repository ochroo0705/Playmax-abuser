# Architecture

## Runtime

The loopback Node.js server serves index.html and keeps one polling timer per process. Start and pause are same-origin POST requests. The dashboard reads masked summaries from GET /state. A failed scan pauses polling. An in-flight browser scan finishes before a pause discards its results.

## Input boundaries

- **Saved statement** — reconcile.mjs checks the configured active account header, four statement columns and row structure. The source lacks detail references. This mode uses memory only.
- **Browser demo** — golomt.mjs opens a synthetic page in a fresh offline Playwright Chrome context. It checks a unique account card, active name and displayed account number before opening each row. Dialog account, amount, message and time must agree with the row. Missing or mismatched details abort the batch. Only rendered rows are scanned. The S-prefixed reference pattern, dialog layout and Escape behavior remain assumptions.
- **Fixture demo** — demo.json provides synthetic references and save outcomes. Never use real transactions in this file.

## Decision rules

The parser accepts 3–7 ASCII digits beginning with 1–9. An optional hyphen followed by a name containing letters, spaces or hyphens is treated as sender text. This convention is inferred from samples. A valid ID format cannot establish account existence.

Positive whole MNT amounts map to the same number of points. Fractional amounts other than .00 require review. The sole proposed action is Хэтэвч рүү нэмэх.

SQLite uses an immediate transaction and a unique reference key within each demo database. Distinct references for the same customer are independent. A different ID or amount on the same reference triggers conflict review. The demo does not establish that references are globally unique.

| Simulated evidence | Result |
| --- | --- |
| Form closed and fresh Амжилттай хадгалагдлаа. toast in one attempt without error | Simulated success |
| Explicit synthetic user_not_found | Missing user, hold |
| Хадгалах үед алдаа гарлаа! or incomplete evidence | Uncertain, hold |

An existing hold remains on subsequent scans. No code writes to Playmax. A future live adapter must persist intent before submitting, bind confirmation to the specific payment and avoid automatic retries after uncertain outcomes. Local uniqueness alone cannot guarantee exactly-once external effects.
