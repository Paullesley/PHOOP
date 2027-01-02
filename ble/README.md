# Tempo Bluetooth test

Standalone 60-second foreground check for Web Bluetooth. Open https://tempo-ble.paullesley123.workers.dev in Bluefy on iPhone, or Chrome or Edge on Windows with Bluetooth enabled. The normal Tempo home-screen shortcut does not run this test.

1. Wear the Air, enable Share heart rate in Google Health, and disconnect other heart-rate viewers such as nRF Connect.
2. Tap **Connect Fitbit Air**, grant Bluetooth access and select **Google Fitbit Air**. If missing, try the broader picker under **Having trouble connecting?**.
3. Keep the page visible and the phone awake. The clock starts on the first valid packet. Hiding the connected page interrupts the test.
4. Capture the result with **Connection details** expanded. If sharing screenshots, omit unrelated personal information. A reload clears the results.

## Interpretation

The page tries the Air service seen on iOS and falls back to 180D if discovery or subscription fails. It subscribes only to 2A37. There is no motion capture or workout import. A successful subscription without usable values times out after 20 seconds.

Each valid notification counts once, including repeated values. The median and longest gaps use consecutive browser receipt times from a monotonic clock. Time waiting for the first packet and trailing silence are excluded from the intervals. Five seconds of silence suppresses the live number. No measurement timestamp is available for estimating end-to-end delay. An invalid packet can also indicate the monitor explicitly reported lost contact.

Only static files under public/ are hosted. No login, persistence, analytics, API, device IDs or health uploads. Anyone can access the page, but each browser connects to its own selected device.

## Local verification

From the repo root with CHROME_PATH set, run `node ble/test.cjs`. Set BLE_CAPTURE to a local directory for synthetic screenshots. BLE_TEST_URL can point to the hosted tester to check the same flows with simulated data. This suite does not exercise an iPhone radio.

Use the repository's pinned Wrangler with `deploy --config ble/wrangler.toml --dry-run` to validate the separate static package. Never deploy the repository root as the asset directory.
