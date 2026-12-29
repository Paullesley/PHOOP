# Tempo

Tempo is a private, phone-first fitness dashboard for friends who use Fitbit and Google Health. It presents sleep, recovery, workouts and personal trends, then lets members explicitly choose which summaries to share.

Tempo is not affiliated with Google, Fitbit or WHOOP.

## Screenshots

Screenshots use only fictional sample data:

- [Recovery dashboard](docs/screenshots/Recovery.png)
- [Muscle overview](docs/screenshots/Muscles.png)
- [Personal log](docs/screenshots/Personal.png)

All figures and readings in these screenshots are synthetic. The `Personal` and `Matched` labels indicate test modes, not real users or health exports.

## What it provides

- Daily sleep, heart-rate and recovery views
- Strength and cardio workout logging
- Optional Fitbit/Google Health imports
- 30-day saved summaries with per-friend opt-in sharing
- Private browser or account sync
- iPhone home-screen/PWA support
- Local and disposable test fixtures

## Costs and limits

Each group pays for its own accounts. Cloudflare Workers Free and Durable Objects Free usage may be enough for a small pilot, but limits and pricing can change. Google OAuth projects are subject to Google's verification and testing policies. Do not publish health data to a public audience.

There is no app-store binary, paid service or central Tempo account system. The operator of a deployment controls its data and should explain that access to members.

## Fresh setup

Follow [SETUP.md](SETUP.md). It covers Cloudflare, Google OAuth, deployment, invitations and a first friend test.

For existing deployments, see [ONLINE.md](ONLINE.md).

## Development

Use Node.js 22.13 or newer for the SQLite tests, npm and Python 3. Run the checks before configuring a new group.

```sh
npm ci
npx playwright install chromium
npm test
```

Open `index.html` for the offline demo. Windows users can launch `Preview on iPhone.cmd` on a trusted private network or `Start Friends.cmd` for a local browser test. The optional `My Tempo key.cmd` viewer works on the Windows profile that originally protected the owner key.

## Privacy and security

See [SECURITY.md](SECURITY.md). Sharing stays opt-in and per friend. Recovery scores are experimental estimates, not medical advice.

## Licence

MIT. See [LICENSE](LICENSE).
