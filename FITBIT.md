# Fitbit in Tempo

Open [Tempo](https://YOUR_APP_URL/) in Safari and sign in with your own Tempo key. Each member needs their own Google Health account. Connecting a tracker is separate from sharing a week with friends and from encrypted log backups.

## One-time setup for the group owner

1. [Create a project](https://console.cloud.google.com/projectcreate) named **Tempo Circle** with no billing. Skip free trials. Stop if asked for a card or a paid service.
2. Check the selected project, then [enable Google Health API](https://console.cloud.google.com/apis/library/health.googleapis.com).
3. Set up [Google Auth Platform](https://console.cloud.google.com/auth/overview) as **Tempo Circle** using your own support and contact email. Choose **External** and keep publishing in **Testing**. Under [Audience](https://console.cloud.google.com/auth/audience), add only the personal Google emails of consenting testers, including yourself. Each person must already have opened Google Health with that account. [Google's setup guide](https://developers.google.com/health/setup) explains the 100-user testing cap and seven-day reconnection.
4. Under [Data Access](https://console.cloud.google.com/auth/scopes), select and save these three read-only Google Health scopes.

```
https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly
https://www.googleapis.com/auth/googlehealth.sleep.readonly
https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly
```

5. Under [Clients](https://console.cloud.google.com/auth/clients), create a **Web application** client. Add this exact authorized redirect URI.

```
https://YOUR_APP_URL/fitbit/callback
```

6. Download the client JSON into a private local folder outside OneDrive. Keep it out of chat and source control. With the original Windows profile and Wrangler signed in, run the following from the project folder in PowerShell, substituting the downloaded path.

```powershell
.\cloud\connect-google.ps1 -ClientFile "$env:USERPROFILE\Downloads\client_secret_example.json"
```

The installer checks the redirect, generates a random encryption key protected by Windows in the local TempoAir folder and sends the settings through standard input to the Cloudflare Worker secret TEMPO_GOOGLE. Keep that key for future secret updates. The browser never receives the client secret. Adding another tester only requires adding their address and issuing a separate Tempo invite.

## Each member

1. Pair and sync your Fitbit in Google Health. In the same browser you used to sign in to Tempo, choose **More → Fitbit → Agree and connect with Google**. Choose the same personal Google account. Review the [privacy notice](https://YOUR_APP_URL/privacy.html) and permissions. Only approve the app set up by your group.
2. Tempo checks on open and every 15 minutes while active. **Refresh now** checks after a workout. There is no background archive. Daily summaries, exercise and sleep cover 29 days, HRV up to 30, minute activity and oxygen 7, and detailed heart rate 2. Availability depends on the tracker and granted permissions. Loading older history pauses automatic updates on that device. Tap **Resume automatic sync** to return to today.
3. Compare the first synced day, sleep and workout with Google Health. Inspect missing fields in **More → Data lab**. A missing reading is unknown. Reconnect when prompted, typically every seven days during testing.
4. **Disconnect Fitbit** stops future access for this Tempo account on all devices. Close other tabs to clear readings. If Google did not confirm revocation, remove Tempo in [Google connections](https://myaccount.google.com/connections). Manage previously saved files, logs and shared weeks separately.

Before a public release, review [Google verification requirements](https://developers.google.com/health/app-verification) and the [Google Health data policy](https://developers.google.com/health/policies/health-api-developer-user-data-policy). This private testing setup does not establish production approval or guarantee future pricing.
