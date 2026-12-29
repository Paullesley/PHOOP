# Tempo for a private group

For the hosted app, see [Connect your Fitbit](FITBIT.md). The group owner sets up Google Health once. Each member connects separately under **More → Fitbit**.

Open [Tempo](https://YOUR_APP_URL/) in Safari or a desktop browser. This deployment uses [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) and [SQLite-based Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/). No Zero Trust subscription, billing information, separate domain or third-party login is required. The PC can be switched off. Free-tier limits can interrupt service, so keep the account on Free.

## Sign in and invite friends

1. On the owner's Windows PC, open **My Tempo key.cmd** in the Fitbit folder. It reveals the private owner key. Use it only on your Tempo site and save it in a password manager. Anyone with the key can sign in as you. Never send it to friends or paste it in chat.
2. Open Tempo and paste the key. Use **Friends** to choose your nickname. You can also use **More → Manage group** before creating your nickname.
3. Create one invite link at a time under **More → Manage group**. Send it privately to one person. A link works once for 24 hours. Anyone with the link can use it first. Cancel unused links if needed.
4. Each friend should open the link in their own browser, tap **Join Tempo**, then save the personal key shown once before continuing. On other devices, sign in with this personal key. Friends never need your owner key or a Cloudflare account.
5. After both people create nicknames in Friends, tap **Add friend → Create invite code**. Send that code privately. The other person enters it under **Add friend**. Refresh Friends, verify the name and accept the request. Both accounts can now send individual summaries. Nothing is shared automatically.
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

- An account uses a random private key instead of an email address or password. The server stores key digests. The Windows owner key is encrypted for your Windows login under `%LOCALAPPDATA%\TempoAir\circle-owner.json`. Back it up in your password manager. Copying the encrypted file to a new PC does not guarantee recovery.
- An owner can cancel invitations and remove members. Removal deletes that member's access, profile, connections, shared weeks, synced log and files. Use it before issuing a replacement invitation if a member loses their key. There is no email reset. The group is limited to 20 people including the owner and outstanding invites.
- Signing in issues a seven-day session. Use **More → Sign out** to revoke the current session. Use a personal device and browser profile. Signing out does not erase the local log. Five sessions can be active per account.
- The site stores nickname, group membership, invitations, connections, explicitly shared summaries and, if you opt in per friend, automatic-sharing field choices plus up to 35 days of dated daily summaries for those selected fields only. The operator controls this storage. It is not end-to-end encrypted. Unsaved weekly shares expire after seven days. Copies and provider backups may persist.
- Private sync uses AES-GCM in the browser with a key derived from the sign-in key via HKDF. Cloud storage holds ciphertext plus timestamps, sizes, IDs and version metadata. The login service receives your key over HTTPS during sign-in and the operator controls the code. This does not protect against a malicious operator. Changing the sign-in key cannot unlock older encrypted files. The browser stores a non-exportable encryption key and readable local copies. Sign-out removes the encryption key but retains local entries. See the [Google Health policy](https://developers.google.com/health/policies/health-api-developer-user-data-policy) before sharing Google data.

## Updating the existing deployment

Use the original owner's Windows login and the pinned Wrangler version in this directory. The build reads only the digest into the Worker. Its frontend file list excludes private credentials, local storage and test files. Keep `cloud/bundle.mjs` out of source control.

```powershell
npx --yes wrangler@4.177.0 whoami
npx --yes wrangler@4.177.0 deploy --dry-run
npx --yes wrangler@4.177.0 deploy
```

Run `powershell.exe -NoProfile -File cloud/owner.ps1 -Verify` to verify the protected key without displaying it. The first-time setup flag `-Initialize` creates a key only when the file is missing. Never initialize on a new PC to update an existing deployment unless you intend to replace its owner key. Replacing the owner digest revokes existing owner sessions.

## Typography

[WHOOP's design guide, page 3](https://developer.whoop.com/assets/files/WHOOP%20-%20Brand%20%26%20Design%20Guidelines-bdea3554e94b4ea09e68695b1e8dc8e7.pdf#page=3) specifies Proxima Nova for words and DINPro for numbers. Tempo looks for those fonts locally and retains its system font where unavailable. The project includes no commercial font files.

For consistent mobile rendering, if you have permission to self-host these webfonts on this domain, put the following licensed WOFF2 files outside the project. Set `$env:TEMPO_FONT_DIR` to that directory before the dry run and deployment. The build then embeds those files in the protected app. Check that the dry run lists all four fonts. The generated cloud/bundle.mjs contains any included font files and should remain private.

- ProximaNova-Regular.woff2
- ProximaNova-Semibold.woff2
- ProximaNova-Bold.woff2
- DINPro-Bold.woff2

## Local checks

With Playwright available and CHROME_PATH set to a headless Chrome executable, run `npx --yes --package=wrangler@4.177.0 -c "node cloud/test-runtime.mjs"`. Tests use a temporary Worker copy, generated credentials and disposable local SQLite storage. They cover multi-device access, privacy, invitation expiry, revocation and persistence through a restart.
