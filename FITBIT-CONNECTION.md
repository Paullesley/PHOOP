# Tempo Fitbit connection update

## Fix the live Worker

The uploaded Tempo Worker uses `redirect: 'error'` to prevent Google requests from being redirected. With its June 2026 compatibility date, Cloudflare rejects the option before sending the request unless [fetch_redirect_error](https://developers.cloudflare.com/workers/configuration/compatibility-flags/#reject-redirects-in-fetch) is enabled. In a local test of the original code, enabling this flag alone changed the callback from retry to linked with a simulated Google provider.

1. In Cloudflare, open **Workers & Pages → tempo → Settings → Runtime**. Find **Compatibility flags** and choose **Edit**.
2. Add `fetch_redirect_error` as an individual flag. Preserve the existing flags and date. Save and deploy the settings change. If the site already has that flag or uses a date on or after December 22, 2026, check for a different cause before changing anything.
3. Keep the flag in your Windows project's `wrangler.toml` so the next deployment retains it. If the file is unchanged from the original upload, use the copy included here. Otherwise merge the flag into the existing top-level `compatibility_flags` array.

No other files need to be deployed for the dashboard fix. If the dashboard does not offer this flag, use the Windows deployment steps below.

## Verify the connection

1. Open Google Health on your iPhone. Sign in with a personal Google account and complete profile setup or migrate your existing Fitbit profile. You can try this before the tracker arrives.
2. In the same browser where you are signed in to Tempo, choose **More → Fitbit → Agree and connect with Google**. Select the same account and review the requested read permissions.
3. Reopen **More → Fitbit**. A **Disconnect Fitbit** button confirms a saved connection even when there are no readings yet.

Google describes the [profile requirement](https://developers.google.com/health/setup#link-google-health) and the [unlinked account response](https://developers.google.com/health/troubleshooting#412-precondition-failed).

## What the update changes

The original app can show the same retry message for a rejected code, a missing refresh token or a server exception. This update distinguishes those failures from a missing Health profile. It also explicitly sets the Google token request form content type. It does not replace credentials, change account storage or expand read permissions.

## Optional update for the owner

This archive contains the compatibility setting, improved diagnostics and tests. Deploy from the original Windows profile used to manage Tempo.

1. Extract the update to a separate folder. Back up your original project. Compare any newer local changes before copying wrangler.toml and the five code files into the original Fitbit folder, preserving the cloud subfolder.
2. From PowerShell in the original Fitbit folder, run the checks below one at a time. Stop if a command fails, the owner key is missing, or Wrangler shows a different account. Keep the current owner key and Google settings.

```powershell
powershell.exe -NoProfile -File .\cloud\owner.ps1 -Verify
npx.cmd --yes wrangler@4.177.0 whoami
npx.cmd --yes wrangler@4.177.0 deploy --dry-run
```

3. If the checks pass and you want to update the live tempo Worker for everyone, run the following command. The build regenerates the web bundle.

```powershell
npx.cmd --yes wrangler@4.177.0 deploy
```

4. Reload Tempo and retry the connection. Share only the visible error text if you need help. Keep keys, codes, Google client files and callback addresses private.

To roll back, restore the backed-up files and repeat the checks and deployment.
