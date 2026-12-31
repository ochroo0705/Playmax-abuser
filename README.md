# Playmax payment preview

Offline reconciliation prototype for comparing incoming Golomt payments with intended Playmax wallet credits. All registration responses are simulated. No login, live polling or credit submission is implemented.

## Quick start

Use Node.js 24 with npm. From the repository root run

    npm ci --ignore-scripts
    node server.mjs --demo

Open [the demo](http://127.0.0.1:8791), set the minimum and maximum seconds, and select **Start / apply**. Expect seven synthetic rows, including a repeated reference, invalid ID, missing user, ambiguous save and simulated success. Previously previewed rows retain their state. Pause stops scheduling. Closing a tab leaves the server running. Ctrl+C stops it.

| Mode | Command | Input |
| --- | --- | --- |
| Demo | node server.mjs --demo | Synthetic demo.json |
| Browser demo | node server.mjs --browser-demo | Local mock in installed Google Chrome on [port 8792](http://127.0.0.1:8792) |
| Saved statement | npm start | Private local HTML and account name on port 8791 |

Run only one mode per port. Each scan starts immediately on Apply, then waits a random whole number of seconds in the inclusive range 1–86400 between completed scans. Restart resets the interval to 60–120 seconds and pauses scheduling.

## Private offline input

Keep account.local.txt beside server.mjs with exactly one authorized account name on one line. Save the statement as Хуулга _ Голомт банк.html beside it. Both files are excluded from Git. Start the saved statement mode only on a trusted computer. It parses text without executing page scripts. The active header must match the configured name. Missing transaction references require review.

## Verification and documentation

Run npm test with Google Chrome installed. The tests use synthetic data. Run node --test reconcile.test.mjs for the browser-independent subset.

- [Progress and next milestones](PROGRESS.md)
- [Architecture and reconciliation rules](ARCHITECTURE.md)
- [Data handling and recovery](SECURITY.md)
