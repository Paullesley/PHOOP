# Tempo iPhone pilot

Local prototype for one iPhone running iOS 16 or newer. This is source code for Xcode. It is unsigned and has not yet been compiled or tested with an iPhone. No App Store purchase, paid team, npm install, Cloudflare access or GitHub upload is needed.

## Before borrowing the Mac

Ask the owner to have Xcode installed, launched once and updated for your iPhone’s iOS version, with iOS platform support downloaded. Bring a data cable, your iPhone, your own Apple Account with access to verification, and the Fitbit. Keep your Tempo key in your password manager. The Mac does not need that key. Keep the current free web app installed.

## On the Mac

1. Use a temporary macOS user account if possible. Unzip Tempo-iPhone-pilot.zip to a normal local folder. Open the Tempo-iPhone folder.
2. For a quick unsigned check, open Terminal there and run `sh check-mac.sh`. It checks the property list, runs Swift packet fixtures, and builds against the iPhone SDK without signing. The script writes build files in the Mac's temporary directory. No secrets or uploads are required. If a check fails, keep the first error message. Remove identifying paths and account details before sharing it.
3. Open **Tempo.xcodeproj** in Xcode. Under **Xcode → Settings → Accounts** (or **Apple Accounts**) add your own Apple Account. Select your free **Personal Team** in the Tempo target under **Signing & Capabilities**. Keep automatic signing enabled. If the bundle identifier is taken, change it once to something unique and keep that value for subsequent builds.
4. Connect and unlock the phone. Trust the Mac if appropriate and select your physical iPhone as the run destination. Enable Developer Mode on the phone under Settings → Privacy & Security if Xcode requests it. This may require a restart. Do not disable other security settings.
5. Click Run. If prompted by iOS, trust your own developer identity under Settings → General → VPN & Device Management. Use your own team only. There is no need to enroll in a paid program.
6. Launch Tempo on the phone. Sign in there with your existing Tempo key. This is a new app container with its own cookies and local storage. If you have unsynced logs in Safari or Bluefy, sync them there first. The app needs the existing Tempo website and an internet connection to load the dashboard. If Fitbit needs linking again, complete the Google flow in Safari under the same Tempo account, then return to Tempo and refresh.
7. Before returning the Mac, remove your Apple Account from Xcode, sign out of the temporary macOS user and have its owner remove that user and its files. Do not share passwords or export signing keys.

A free Personal Team provisioning profile expires in seven days. Rebuild and reinstall through Xcode to keep using the native app. Preserve the same signing team and bundle ID and sync personal logs before reinstalling. This first pilot does not implement Windows renewal or distribution to friends.

## First radio test

Disconnect the standalone tester, Bluefy and nRF Connect. In Google Health choose Connections → Fitbit Air → Share heart rate → Get started. Keep only your band broadcasting nearby. In the new Tempo app open Today in Personal or Fitbit mode, tap the heart rate, then Connect Fitbit Air. Allow Bluetooth. The first nearby device whose name contains Fitbit Air requires your explicit confirmation. Cancel if you cannot identify it. There is no scan for unlabelled devices in this prototype.

1. Verify a changing BPM and approximately 60 readings in one minute with Tempo open. The simulator cannot validate the radio.
2. Disconnect and reconnect to reset the counters. Record count and longest gap. Switch to another app for five minutes. Return and note the increase in background count and the longest gap.
3. Repeat from a new session with the screen locked for five minutes. Check for fresh BPM on return. Avoid force-quitting during these tests. Compare each result with the foreground rate. A counter that rises by only a few readings is insufficient evidence for continuous delivery.
4. Stop using Disconnect Bluetooth and verify the Live label clears. Counters reset on disconnect. No screenshots of personal data are required. Record just duration, count, background count, median and longest gap.

The counter measures valid Core Bluetooth callbacks while the scene is backgrounded. It does not measure sensor latency or distinguish locked from switched apps. The median covers up to 59 recent gaps. The longest gap covers consecutive readings across the session, excluding trailing silence. A suspended or terminated app can miss data. The app attempts two reconnects per interruption, stops on a page reload, and limits a session to three hours, checked on callbacks and wake. It does not promise continued logging after force-quit or process termination. Disconnect manually when finished.

## Architecture

Swift owns the Bluetooth session. Only the exact HTTPS Tempo host in the main frame can call the bridge. The bundled Native.js adapter runs on the signed-in dashboard and uses its existing heart-rate UI. It depends on the hosted UI's function names. If the dashboard changes, retest this adapter. If no Connect button appears in Personal mode, confirm the signed-in website is available and check the adapter before changing the cloud service. The app does not display a second foreground Bluetooth picker when scanning. The native background capability is bluetooth-central. There is no HealthKit or location access.

No native history or upload of Bluetooth readings is implemented. Only current BPM and aggregate diagnostics reach the dashboard. Existing website services still handle normal accounts, synced fitness data and friends. Do not use this pilot for medical monitoring.

## References

- [Apple free personal testing limits](https://developer.apple.com/help/account/basics/about-your-developer-account/)
- [Running on a device](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)
- [Core Bluetooth background modes](https://developer.apple.com/library/archive/documentation/NetworkingInternetWeb/Conceptual/CoreBluetooth_concepts/CoreBluetoothBackgroundProcessingForIOSApps/PerformingTasksWhileYourAppIsInTheBackground.html)
