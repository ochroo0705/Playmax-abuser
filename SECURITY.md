# Data handling and recovery

This public repository is for code, documentation and synthetic fixtures only.

- Keep bank and admin exports, account configuration, browser profiles, session cookies, screenshots, logs, archives and databases private. Review staged files and diffs before every push. Ignore rules are a backstop and cannot detect sensitive content in tracked files.
- Bind dashboards to loopback. Do not expose them via tunnels or shared hosts. The UI masks IDs but shows amounts. Local temporary SQLite files under PlaymaxPreview contain synthetic IDs and references in plaintext. Temporary storage can be cleared by the OS.
- Stop polling on an unexpected account, expired authentication, changed layout or conflicting reference. Verify the account and source before resuming. Never bypass access controls.
- A generic save error cannot prove that no credit occurred. Before any retry, compare authorized registration history with the intended recipient, amount and transaction. Escalate unresolved cases for manual review. Do not clear the registry to force a retry.
- Report security problems privately to the repository owner. Do not attach real statements or credentials to issues. If credentials are exposed, revoke them and notify the owner promptly.
