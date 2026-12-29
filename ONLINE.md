# Tempo for a private group

For the hosted app, see [Connect your Fitbit](FITBIT.md). The group owner sets up Google Health once. Each member connects separately under **More → Fitbit**.

Open the Tempo URL for your deployment in Safari or a desktop browser. The deployment uses [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) and [SQLite-based Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/). Free-tier limits can interrupt service.

## Sign in and invite friends

1. Use your saved Tempo key. If your original owner key was saved in Windows protected storage, open `My Tempo key.cmd` on that PC. For a new group, save the key printed during initial setup. Anyone with it can sign in as the owner. Never send it to friends or paste it in chat.
2. Open Tempo and paste the key. Use **Friends** to choose your nickname. You can also use **More → Manage group** before creating your nickname.
3. Create one invite link at a time under **More → Manage group**. Send it privately to one person. A link works once for 24 hours. Anyone with the link can use it first. Cancel unused links if needed.
4. Each friend should open the link in their own browser, tap **Join Tempo**, then save the personal key shown once before continuing. On other devices, sign in with this personal key. Friends never need your owner key or a Cloudflare account.
5. New group members appear in Friends after choosing a display name. To reconnect after removing someone or connect an older account, use **Add friend → Create invite code**. The other person enters the code under **Add friend**. Refresh Friends, verify their name and accept the request.
6. Select a friend's card, choose **Share my week**, pick your fields, preview them and confirm. Optionally enable **Keep updating automatically when I open Tempo** and/or **Save 30-day history for this friend (keeps up to 35 days)** — both stay off unless you opt in for that friend. Use **Pause auto-sharing** to stop automatic refreshes, **Clear saved history** to delete saved history, or **Stop sharing** to turn off auto-sharing, clear history and withdraw the week immediately. Unchecking a field removes it from saved history. Removing a connection removes both shares and saved history. Already seen data cannot be recalled.

## Account sync

1. On the device with your entries, open **More → Account sync → Turn on sync**. If prompted, sign in again once to unlock encryption. Select **Merge and turn on sync** on any additional device with existing entries. An empty browser restores the enabled log when you sign in with the same key.
2. Workouts, sets, muscle mappings, check-ins, recovery tests, sleep, nutrition, journal notes, habits and settings sync privately. Samples never upload. Friends sharing remains separate.
3. Saving starts a sync. Tempo checks on reconnect, on focus and every 90 seconds while visible. Wait for **Synced** before switching devices or use **Sync now**. Different entries merge. If two devices edited one entry, compare the changes and choose which version to keep.
4. To migrate an offline log, open the original file in its usual browser. Go to **More → Export personal log**. In the hosted app choose **More → Account sync → Import a personal log export** and review the merge. The exported JSON is unencrypted.
5. Import a Fitbit file in **Data source**. With sync on, choose **Save current Fitbit file**. Optionally save future imports automatically on that device. On another device, open the copy in **More → Account sync → Fitbit snapshots**. Archives stay separate and download on demand. This does not fetch readings automatically from Google.
6. Each account has 2 MiB for its compressed log and 24 MiB for up to 128 compressed files. Local browser capacity is separate. Keep originals. Check sync before clearing the device.
7. **Pause on this device** keeps both copies. **Clear personal log** clears this browser and pauses sync. **Delete synced log and files** removes the account copies and keeps local entries. Other devices pause on their next check. Withdraw shared summaries in Friends separately.

## Access and privacy

- An account uses a random private key instead of an email address or password. The server stores key digests. The owner key is shown once during setup and must be backed up in a password manager. Replacing it revokes owner access.
- An owner can cancel invitations and remove members. Removal deletes that member's access, profile, connections, shared weeks, synced log and files. Use it before issuing a replacement invitation if a member loses their key. There is no email reset. The group is limited to 20 people including the owner and outstanding invites.
- Signing in issues a seven-day session. Use **More → Sign out** to revoke the current session. Use a personal device and browser profile. Signing out does not erase the local log. Five sessions can be active per account.
- The site stores nickname, group membership, invitations, connections, explicitly shared summaries and, if you opt in per friend, automatic-sharing field choices plus up to 35 days of dated daily summaries for those selected fields only. The operator controls this storage. It is not end-to-end encrypted. Unsaved weekly shares expire after seven days. Copies and provider backups may persist.
- Private sync uses AES-GCM in the browser with a key derived from the sign-in key via HKDF. Cloud storage holds ciphertext plus timestamps, sizes, IDs and version metadata. The login service receives your key over HTTPS during sign-in and the operator controls the code. This does not protect against a malicious operator. Changing the sign-in key cannot unlock older encrypted files. The browser stores a non-exportable encryption key and readable local copies. Sign-out removes the encryption key but retains local entries. See the [Google Health policy](https://developers.google.com/health/policies/health-api-developer-user-data-policy) before sharing Google data.

## Updating the existing deployment

Keep the existing local settings. For a fresh checkout of the original Windows deployment, run this once from that Windows profile after replacing the placeholders.

```sh
npm run setup -- --windows-owner --worker=YOUR_WORKER_NAME --app-url=https://YOUR_WORKER_URL
```

This copies only the owner digest into ignored local configuration. Google credential updates reuse the original Windows-protected encryption key. For portable setups restore the original ignored settings and encryption key from your own backup.

Run `npm test` and `npm run build` locally. To publish an update, check the Worker name in `.tempo.config.json` and use `npm run deploy -- --confirm-update=YOUR_WORKER_NAME`. The deployment script supplies the Worker name to Wrangler. The tracked configuration uses a generic name.

## Typography

Tempo uses locally installed Proxima Nova and DIN Pro when available and falls back to system fonts. To supply licensed web fonts, set `TEMPO_FONT_DIR` to a folder containing the four WOFF2 files named in `cloud/build.mjs`.

## Local checks

Run `npm test` after installing Chromium with Playwright. Set `CHROME_PATH` to use another local Chromium executable. Tests use a temporary Worker copy, generated credentials and disposable local SQLite storage. They cover multi-device access, privacy, invitation expiry, revocation and persistence through a restart.
