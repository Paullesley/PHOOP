# Fresh setup guide

This guide creates one independent Tempo deployment. It is not a hosted shared service: each friend group uses its own Cloudflare account, Google project and keys.

> **Do not use this setup to modify an existing live deployment.** It creates a new independent group and owner identity unless you explicitly import the existing owner digest. Google OAuth encryption must retain the existing box.

## 1. Prerequisites

Install:

- Node.js 22.13+
- npm
- Python 3
- Git

Log in to:

- A Cloudflare account
- A Google Cloud account

Clone the repository and install pinned tools:

```sh
npm ci
npx playwright install chromium
npx wrangler login
```

## 2. Configure Tempo

Run:

```sh
npm run setup
```

Enter:

- A unique Worker name
- The HTTPS app URL after Cloudflare creates the Worker
- A Google OAuth web client ID
- The matching Google OAuth client secret

Save the owner key printed by setup in a password manager. It is the only owner key; no file or secret will reproduce it. Do not send it to friends.

If a Worker does not exist yet, enter the Worker name first, deploy once, copy the resulting `workers.dev` URL, then rerun setup with `--app-url=https://...` and Google credentials.

Arguments are available for automation:

```sh
npm run setup -- --worker=your-tempo-name --app-url=https://your-tempo-name.example.workers.dev
npm run setup -- --google-client-file="/private/path/client.json"
```

For an existing group, follow the [update instructions](ONLINE.md#updating-the-existing-deployment).

Do not keep `.tempo-owner.json`, `.tempo-google.json`, Google secrets or downloaded credential JSON in Git. Reusing `.tempo-google.json` preserves the encryption box on repeated setup runs.

## 3. Google OAuth

In Google Cloud:

1. Create a project and configure the OAuth consent screen.
2. Add yourself under **Test users** while the project is testing.
3. Create an OAuth **Web application** client.
4. Add `https://YOUR_APP_URL/fitbit/callback` as an authorized redirect URI.
5. After the first deployment, follow [Fitbit setup](FITBIT.md) to import the Google web client file.
6. Before public use, review Google's Health API policies and data verification requirements.

Never commit the client secret or downloaded Google JSON file.

## 4. Deploy

Run:

```sh
npm test
npm run deploy -- --confirm-new-deployment=YOUR_WORKER_NAME
```

Open the deployed URL and sign in with the owner key printed during setup.

## 5. Invite one friend

1. Open **More → Manage group**.
2. Create a single-use invite.
3. Send the link through a private channel.
4. The friend opens it, chooses **Join Tempo**, and saves their personal key.
5. The new member chooses a nickname in Friends and automatically connects with the existing profiles.
6. Each person selects fields and confirms sharing separately.

## 6. Friend test

Have one outside tester perform setup from this guide. Record every question. If they must ask, fix the guide or script. Do not provide passwords or private keys over chat.

## 7. Updating

```sh
npm ci
npm test
npm run deploy -- --confirm-update=YOUR_WORKER_NAME
```

Keep `.tempo-owner.json`, `.tempo.config.json`, Google credential JSON, exports and browser logs out of Git.
