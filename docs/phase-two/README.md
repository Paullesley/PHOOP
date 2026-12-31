# Tempo personal tools

Use More → My setup for preferences and calendar reminders. More → Data coverage controls the optional Fitbit archive. Each connected member chooses independently. The archive initially uses the current Fitbit window. Loading earlier windows from Fitbit settings adds dates. Resume automatic sync after looking back. Clearing the archive removes that section of the log, leaving manual entries, exported copies and separate snapshot files intact.

Reports can use the latest available daily values for 730 recorded dates. Overlapping imports replace individual measurements, never sum them. Missing fields keep their previous value, so a correction that removes a reading upstream may require clearing and reloading. Live plots, Friends and morning tests never read archived values. Imported snapshots and sample records do not populate the archive.

## Closed-app sync feasibility

The current browser compresses and encrypts the personal log. A scheduled Worker has no unlocked log key. Keep the existing foreground refresh and do not move that key to the server. A future scheduler could queue encrypted per-member summaries for the next unlocked session. It would require separate opt-in, key setup, expiry, revocation and deletion handling. No scheduled jobs or paid services are configured by this change.

For ten members at four refreshes per day, 17 streams would take at least 680 upstream page requests per day before pagination, retries and token refreshes. This is an illustrative workload, not a quota guarantee. Check actual pagination, CPU, subrequests, storage and Google API quotas before enabling a scheduler. See [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/).

The daily calendar export contains a generic recurring reminder only. Import it once in a calendar app. Edit or delete imported events there. In-app prompts require Tempo to be open. No push service is configured.

Use a horizontal, tightly framed EAN-13 or UPC-A photo with clear margins. The private lookup uses previous meals. Confirm the label before saving. Images are decoded locally and discarded.

## Synthetic review

[Setup before](setup-before.png) · [Setup at 320px](pilot-welcome320.png) · [Setup at 390px](pilot-welcome390.png)

The release checks cover the 730-date limit after merging two archives, preserving collection preferences when importing a backup, session isolation and independent personal training histories. Historical Fitbit windows and pending refreshes suspend automatic sharing. Repeat the following checks on a real iPhone before relying on the predictions.

1. Join from a new account, choose goals and verify that archive collection starts off.
2. Enable daily summaries, load an earlier window and resume live readings. Compare overlapping steps, sleep, HRV and resting heart rate with Google Health.
3. Restore on a second device and check the archive. Confirm a friend can see only the selected summaries.
4. Try barcode photos and a calendar import, then check reminder time and remove the test event.
5. Record morning ratings before checking scores. The agreement panel measures relative ordering, not clinical accuracy.

[Before](pilot-before.png) · [More](pilot-more390.png) · [Coverage](pilot-coverage320.png) · [Programme](pilot-gym320.png) · [Food lookup](pilot-food320.png)

Run `node test_pilot.cjs` with CHROME_PATH pointing to Chrome. PILOT_SHOTS=1 writes synthetic previews in the project root. Test real barcode photos, calendar import, long-term archive reconciliation and Fitbit sync on iPhone separately.
