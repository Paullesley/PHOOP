# Privacy and security

## Data

Tempo can store account profiles, nicknames, invitations, explicitly shared summaries, optional 30-day saved summaries, and personal account-sync ciphertext. The deployment operator controls the server and may be able to access data stored by the app.

Shares are opt-in and per friend. Removing a friend connection removes its shares and saved history. Provider backups and copies already seen may persist.

Recovery scores are experimental estimates, not medical or clinical measurements.

## Authentication

Accounts use random private keys rather than passwords or email. Keys grant access to accounts and must be backed up in a password manager. There is no email reset or identity verification.

Each new deployment must use a unique owner key and independent Google OAuth project.

## Reporting

If you discover a vulnerability or accidental secret exposure:

1. Stop the deployment if credentials may be active.
2. Rotate Google, Cloudflare and owner credentials.
3. Remove test data and logs.
4. Open a private security report through the repository owner's preferred contact method.

Do not send health exports, tokens or private keys in issue reports.
