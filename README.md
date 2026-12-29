# Tempo · Fitbit Air

For the hosted app, see [Connect your Fitbit](FITBIT.md). The group owner sets up Google Health once. Each member connects separately under **More → Fitbit**.

Open **index.html** on your PC. The sample dashboard runs offline without installation. Its 29 nights are invented and its one-minute heart rate points are for demonstration only. Use **More → Data lab** to inspect the available streams and expand a row. After import, each populated stream shows its first Google API record. Time series also show timestamp spacing. The charts are for exploration, with no medical or training recommendations.

## Start today

- **Sample** opens the source menu. Select **Start personal log** to start clean. The sample entries reset on reload. Personal entries use this browser's local storage. Workouts, meals, sleep, the journal and your sleep goal are stored separately from the demo. The offline file stays local. The hosted site offers optional encrypted sync in **More → Account sync**.
- **+** opens the quick log. Choose sleep to record bedtime, wake-up and minutes awake on the wake date. Imported sleep takes priority over manual sleep for that day while you are viewing a snapshot.
- **Activity** records strength sets and cardio sessions. Enter reps and kg for each set. Add another set to copy the previous one. Prior sets for the last exercise in the editor appear below it. Select an activity to edit it. **More → Training history** includes weekly totals and pace for distance sessions.
- **More → Journal** logs energy, stress, mood, soreness, focus, habits and notes. **More → Habit insights** compares next-day energy when both groups contain at least three entries. This is a descriptive comparison only.
- **More → Nutrition** totals calories, protein and water from your entries. **More → Export personal log** downloads an unencrypted JSON copy for reference. To restore it online, use **More → Account sync → Import a personal log export**. See the [account sync guide](ONLINE.md). Clearing browser storage deletes the saved entries.

## Friends

Open [Tempo online](https://YOUR_APP_URL/) and sign in with your private key. See [Online setup](ONLINE.md) for owner access and single-use group invitations. The hosted version starts in Personal mode. It has its own browser storage. It does not import existing PC data automatically.

There are two ways to try it locally. The **Friends** tab in Sample mode uses fictional people. It runs entirely in memory, resets on reload, and cannot contact anyone. Tap a friend to see daily charts, accept the sample request, or enter `TEMPOTEST` to simulate sending a request.

### Test two independent profiles

1. On Windows, double-click **Start Friends.cmd** with Node.js 24 installed. The service prints its local address and a private group code for enrolling new profiles. Keep the window open.
2. Open the printed address in two separate browser profiles. In each, choose **Friends → Open pilot**, create a different nickname and enter the group code. If you already use Personal mode, go straight to **Friends**. This origin has separate storage from the offline file. Use test data for this pilot.
3. On profile A select **Add friend → Create invite code**. On profile B select **Add friend**, enter that code and send the request. The friend code is distinct from the group code and expires after 24 hours or one use. Refresh Friends in profile A, verify the requester's name out of band and accept. No stats are shared by accepting.
4. In one profile log a test workout under **+ → Activity**. Open the other person's card, choose **Share my week**, select the fields and review the seven dated summaries. Only the final confirmation sends those values. Refresh Friends in the receiving profile and tap the card to switch metrics.
5. **Stop sharing** withdraws your week. **Remove friend** revokes both weeks and the connection. Tap your own name to delete your Friends profile. Close the console with Ctrl+C. Restarting changes the group enrollment code, while existing profiles persist.

### How private sharing works

The server accepts only seven consecutive dates and the chosen numeric fields. These can include workout count, training minutes, lifting volume, steps, sleep duration, experimental recovery and strain. Workout totals and strain use manually logged activities. Steps and sleep can use an imported snapshot. No raw Google records, routes, workout names, notes, or OAuth credentials are part of the sharing request. Each recipient has a separate selection. A blank day is unknown. The server keeps at most the most recent week per recipient and expires it seven days after sending. Deletion and revocation prevent future retrieval. Previously displayed data and copies someone already made cannot be recalled.

The pilot stores nicknames, browser credential hashes, connections, pending requests, invite codes and shared summaries in an encrypted file under `%LOCALAPPDATA%\\TempoAir\\friends`. The same host holds the encryption key. The operator has access. The browser cookie is the profile credential. There is no lost-cookie recovery, login on a second device, or verified identity. Use your own browser profile. Removing a Friends profile does not delete local logs, and clearing local logs does not remove server shares. Delete the Friends profile before clearing browser storage.

### Local pilot limits

The pilot binds only to 127.0.0.1. The separate phone preview remains a static demo. Other phones cannot reach the pilot through the PC's loopback link. No domain, certificate, remote service, push notifications or automatic Google sync are configured. The service supports a trusted HTTPS reverse proxy by setting `TEMPO_ORIGIN` to the exact HTTPS origin, preserving Host and Origin headers and using the loopback upstream on `TEMPO_PORT` (default 8771). Run only one writer per storage folder. Keep this pilot private. Use synthetic data until hosting, account recovery, access controls, secure key storage, retention, and a privacy and security review are in place.

For actual Google data, each person needs their own consent and test-user configuration. See [Google Health setup](https://developers.google.com/health/setup) and [Google's user data policy](https://developers.google.com/health/policies/health-api-developer-user-data-policy). Review the operator's disclosure, consent and deletion process before a real rollout. The local test service alone does not constitute provider approval.

## Muscle recovery and your split

Open **More → Muscle recovery**. In **Sample** mode the routine is fictional. Switch to **Personal** and log strength sessions with **+ → Activity**. You can select earlier dates and enter past workouts. Your split and ratings stay in this browser. No Fitbit connection is required.

- Give each working set a specific name. The exercise field suggests common lifts. **Exercises** lets you correct automatic matches or assign main and supporting muscles once for an unfamiliar name. This recalculates earlier sets too. Unassigned sets cannot contribute to scores, and partially mapped sessions are left out of pattern learning.
- RIR means reps in reserve. Pick 0 for no reps left, 1–3 for the estimated number left, 4+ for easier work, or Auto for the session effort fallback. Warm-ups stay in the workout log and tonnage but do not count toward muscle recovery or split detection.
- **My split** groups strength sessions over the last 56 days by similarity of their direct working-set counts. Each session is compared with the normalized average profile for each existing group using cosine similarity above 0.70. Repeats on at least two distinct dates qualify. Similar exercises can substitute for each other. Days without a logged session do not establish whether you rested. A next-session hint requires a recurring source and destination with at least two matching transitions and at least two thirds of the observed transitions. Tap a recurring session to see muscle estimates or use the most recent workout as an editable template.
- **Recovery** shows 17 muscle groups. Tap the figure or list for details. Past dates use local end of day. Today uses the time the screen is rendered. The model ignores future starts, and counts all sets of a session in progress with zero elapsed time. No mapped sets in the last 168 hours means no score. The diagram is schematic.
- Rate how recovered a muscle feels on the current date, once per muscle, 6–96 hours after its latest logged session. From four prior check-in days over at least two sessions, Tempo chooses a half-life separately per muscle. It compares prior ratings against model estimates for 12, 16, 20, 24, 28 and 32 hours, penalizing departures from the 20-hour default. This learns your subjective ratings. Seeing the score before rating may influence your answers.

### Learning from performance

After saving a strength session, tap a muscle in **More → Muscle recovery**. The **Gym performance** panel shows the current sets, their reference medians, and the effect on that muscle's score. Use the same exercise name, equipment, setup and weight convention each time. Choose **Deload / skip** when working lighter on purpose, changing equipment or varying technique. The workload still counts, while the session stays out of the performance baseline and supplies no new comparison. Editing or deleting old workouts recomputes the comparisons.

- Tempo matches up to the first three working sets of each exercise by name, set number, exercise position and effort. The number of earlier working sets in the session can differ by at most one. Effort must match exactly at 0–3 RIR, or the same session effort of 7–10 for Auto sets. Warm-ups, zero loads, assisted, banded and explicitly named bodyweight sets cannot provide performance evidence.
- It looks back 56 days and considers up to six matching prior dates. Three dates are needed. It first compares reps at the same weight, then weight for the same reps. If both are lower than on every reference day, it can use both. An unmatched trade between weight and reps has no effect.
- A drop requires two fewer reps or 5% less weight, and at least 2.5 times the median absolute deviation in that measure. A three-rep or 10% drop is treated as large. More than half the comparable sets for that primary muscle must drop. Supporting muscles only get the ordinary workload effect.
- A drop costs 5 points or 10 for a large drop. Multiple drops use their median instead of stacking. The latest comparable session supersedes the previous one. The adjustment halves every 24 hours, is rounded to five points and ends by 48 hours. It only affects the post-workout muscle estimate. It leaves the morning recovery trial alone.
- **Performance by rest interval** compares prior days when the same muscle was trained again after 6 to under 48 hours or 48 to 168 hours. It needs three matched days per group within eight weeks. If drops occur on at least two thirds of shorter breaks and at most a third of longer breaks, Tempo adds four hours to that muscle's estimated load half-life for as long as the pattern holds. Rest intervals include prior supporting work.

[Exercise order](https://pubmed.ncbi.nlm.nih.gov/15705026/) can affect repetitions and [RIR estimates](https://pubmed.ncbi.nlm.nih.gov/34542869/) are imperfect. Rest between sets, form and motivation can also vary. These thresholds are experimental, and the comparison cannot identify which muscle limited a lift or diagnose incomplete recovery.

### Experimental model

Each main muscle receives one set and each supporting muscle half. The multipliers for 0, 1, 2, 3 and 4+ RIR are 1.30, 1.15, 1, 0.80 and 0.55. Auto uses 0.2 plus one tenth of session effort. Each dose halves over the chosen interval. The index is 100 × exp(−remaining dose / 6), rounded to five points and capped at 95. A higher value means less estimated local fatigue. The performance adjustment described above applies after the base score. Cardio, Fitbit readings and the whole-body recovery score do not enter the muscle calculation.

The [resistance-training recovery review](https://pubmed.ncbi.nlm.nih.gov/38689583/) supports considering volume, exertion and individual differences. [Research on fractional sets](https://pubmed.ncbi.nlm.nih.gov/41343037/) concerns long-term training adaptations. Neither validates these specific recovery estimates. The choices above are testable assumptions. Treat results as a log summary, never as medical clearance or a measurement of muscle repair.

### Preview the mobile layout in Safari

On your home Wi-Fi, double-click **Preview on iPhone.cmd** on the PC. Choose your private network address when prompted. Enter the printed HTTP address in Safari on the same network. Keep the window open while previewing and stop it with Ctrl+C. The server serves a fixed set of front-end files. It does not expose the project directory, read logs or receive snapshot uploads. No public deployment is required.

Use the phone preview with sample data. It uses unencrypted HTTP, and anyone who can reach that address can load the interface. The phone has a separate browser log and a change in PC address changes the browser storage location. For your ongoing log use **index.html** on the PC until a secure mobile deployment is available.

### Understanding the dials

- **Sleep** is time asleep as a percentage of your chosen goal. The starting goal is 8½ hours. Tap the schedule to change it. Bedtime subtracts the goal from wake-up time.
- **Recovery** is an experimental 0–100 index. It needs today’s main sleep plus 14 eligible prior nights within 28 days, including four within the past seven. Use `python capture.py --recovery` to request that history. A plain two-day or seven-day capture cannot build the baseline.
- **Strain** uses logged minutes and perceived effort. An imported workout has no effort rating until you log one. Record each session only once. The formula is shown in the strain view. It is independent of WHOOP's algorithm.
- Stress comes from your 1–5 check-in. The health count indicates recorded metrics only. None of these scores have been validated for medical or training decisions.

## Test the recovery score

1. In **Personal** mode, open **Recovery** when you wake up. Record how recovered you feel on a 1–5 scale before checking any device scores. If you already saw a score, skip that day. The rating is never an input to the formula. You can start the habit before the tracker arrives.
2. Once the Air arrives, sync it and run `python capture.py --recovery`. Import the file on the same PC and browser. A test pair needs a rating, capture and import on the wake date within four hours after the recorded sleep end. The four-hour window, 14-night minimum and signal checks are design choices for testing. Late imports still allow browsing.
3. For an optional direct comparison wear both devices, record the rating first, then enter the same morning’s WHOOP score in **Recovery** before the workout. If you do not have WHOOP, the sleep-only comparison still works.
4. Select a repeatable, higher-is-better measure from your usual routine in advance, for example average power in watts during the same fixed-duration cycling session at the same effort. Use comparable conditions and equipment. After a matched morning, use **Log benchmark result** for that day's later session. The first test name and units stay fixed. Skip noncomparable workouts. Knowing a score may influence effort, so this is exploratory.
5. View **Recovery → Is the score useful?**. The report compares Tempo and minutes asleep against your ranking of mornings and separately against your performance. WHOOP is compared only on dates with both scores. For each pair of days with different outcomes, a correct ordering earns one point, a tie earns half, and a reversal earns zero. Pairs share days, so they are not independent observations. Ten days unlocks the display, with no statistical guarantee.
6. Keep your goal and protocol stable. Aim initially for 6–8 weeks of matched mornings after baseline, including poor days. Assess missed low-readiness days and how many ratings could be matched, alongside ordering agreement. Recheck on later weeks before adopting a change. Any retuned formula needs a new version and new evaluation days. Similar point estimates alone cannot establish equivalence.

Only user-approved check-ins, the first eligible morning score, sleep duration, goal, timestamps, optional WHOOP scores and workout results are retained in the local personal log for this test. The raw snapshot is never stored by the dashboard. Later imports and changes to your sleep goal do not overwrite a matched score. The export is unencrypted.

### How R2 works

A qualifying main sleep needs stages, at least three hours of recording, an unambiguous daily resting heart rate and nightly HRV, and readings in at least half its five-minute HRV intervals. [Google describes how its HRV windows are filtered](https://developers.google.com/health/data-types/vitals). Coverage is an estimate based on timestamps. It cannot measure sensor accuracy.

The score starts at 65. Tempo scales log HRV and resting heart rate against the medians and median absolute deviations of prior eligible nights. One spread is the larger of 1.4826 times the median absolute deviation or a floor of 0.10 log units for HRV and 3 bpm for resting heart rate. An increase of one spread adds 10 points for log HRV and subtracts 8 points for resting heart rate. Each contribution is capped at two spreads in either direction. Every 10% shortfall relative to the sleep goal costs 5 points. The final score is rounded and constrained to 0–100. These numbers are hypotheses. There is no calibrated probability, medical interpretation or established WHOOP equivalence.

## Before the Air arrives

You can try the demo immediately. For a manual, offline import the route is Fitbit Air → Google Health on your iPhone → Google Health API → read-only capture on your Windows PC → local dashboard. The local file has no automatic sync. The hosted web app can refresh during use once Google is configured.

1. Use [Google's setup guide](https://developers.google.com/health/setup) to create a Google Cloud project and enable **Google Health API**. Use a personal Google account for Google Health.
2. Under Google Auth Platform, set the audience to **External**, leave publishing in **Testing**, and add your own Google Health email as a test user.
3. Under **Data Access**, select the three read-only scopes below. Health metrics enable heart, oxygen, temperature and breathing analysis. Sleep provides stages and session times. Activity provides movement and workout records. No location, write or ECG permissions are requested.
4. Under **Clients**, create an OAuth client of type **Desktop app**. Download the JSON. Open Windows Explorer at `%LOCALAPPDATA%`, create a folder named `TempoAir` and save the file there as `client.json`. Make sure Windows hasn't added a second .json extension. Keep this file private.

```text
https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly
https://www.googleapis.com/auth/googlehealth.sleep.readonly
https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly
```

## First measurement

1. Use Google Health to pair your Air and sync. Wear it for a normal day, a tracked workout and a full night. The next morning open Google Health near your tracker and confirm that the sleep record is visible. Check that your PC and iPhone have the same time zone.
2. In this project folder open a terminal and run the command below. Python 3.11 or newer is sufficient. The default detailed window covers two days. Recovery mode extends sleep and heart summaries to 29 dates and HRV intervals to 30 to cover midnight. Sign in through Google in the browser that opens. Only authorize your own app. The callback listens on the PC loopback address while you sign in. The program does not save OAuth tokens.
3. In **index.html**, choose **Sample or Personal → Import snapshot** and select the new `air-….json` in `%LOCALAPPDATA%\TempoAir`. The import format is specific to capture.py. Raw Google Takeout files are not supported.
4. Review **Data lab**. The heart rate, HRV and blood oxygen rows show gaps separately for each sleep session as well as for the full capture. In **Health**, switch between the overnight chart and full day. **Trends** opens each day's details when you select a bar.
5. After several nights, run again with `--days 7 --recovery` to check consistency. Each snapshot stands alone. Reimport the latest file to replace the view.

```powershell
python capture.py --days 2 --recovery
```

## What the audit measures

- **Heart rate**. The [Air specifications](https://store.google.com/us/product/google_fitbit_air_specs?hl=en-US) list two-second storage. Compare this with actual API gaps. A two-second median can coexist with long interruptions. The chart averages dense samples into 1,000 horizontal time bins. Statistics and inspection use individual records.
- **HRV**. [Google's vitals guide](https://developers.google.com/health/data-types/vitals) describes five-minute RMSSD windows during staged sleep of at least three hours. Motion and limited signal can remove windows. Daily Fitbit HRV represents the median of valid windows from the main sleep. No beat-by-beat intervals or raw optical waveforms are assumed.
- **Sleep**. [Session data](https://developers.google.com/health/data-types/sleep) can include separate short awakenings. The diagram uses the main session's stage intervals only. Time asleep comes from the summary, so stage totals may differ. Naps remain in the snapshot. Daily oxygen uses the UTC end date, so compare timestamped readings against the session itself.
- **Sources and timing**. The [wearables filter](https://developers.google.com/health/filters) can include other Google trackers linked to the account. The API does not always return a model name. Avoid overlapping trackers during this test. Counts represent returned records, including duplicates. Steps are summed without reconciliation, so overlapping streams can overcount. Daily records keep their reported dates. Other timestamps use the viewing computer's time zone. The first and last days may be partial.
- **Missing records**. A blank result may reflect sync delays, incomplete sleep, insufficient signal or an unavailable metric. Retry after another sync. HTTP 400 suggests a query issue, 401 suggests authentication, and 403 can mean access or API configuration. Recheck the project, permissions and client. Large files over 240 MiB require a shorter capture. Run the script again to sign in afresh.

## Privacy

This folder is in OneDrive. The script reads credentials and saves snapshots outside it by default. The JSON contains sensitive, unencrypted health records. Keep the folder private and delete snapshots when you no longer need them. Do not paste them, authorization codes or client secrets into chat. Share only aggregate counts or gaps if you want help interpreting the result. The page does not upload the snapshot or persist it across reloads. Personal entries are saved locally in the browser. Reloading does not erase the file. You can revoke the app's access through your Google Account.

## Verification

`python -m unittest` runs offline capture tests. `node test_muscles.cjs` checks exercise mapping, split learning and fatigue estimates. `node test_recovery.cjs` checks the model and comparisons. `node test_friends.cjs` tests sharing with isolated browser profiles on loopback. `node check.cjs` runs browser checks with Playwright and Chromium available. You can supply a local Chromium executable through CHROME_PATH. A live OAuth and hardware test still requires your own setup.
