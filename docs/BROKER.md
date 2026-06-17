# Connecting a real Withings account

The app can read your real Withings data (weight, steps, heart rate) once two
things exist: a **Withings developer app** (gives you a Client ID + Secret) and the
**token broker** (a tiny serverless function that holds the Secret — a browser app
can't keep secrets). The broker is already built: `netlify/functions/withings.mjs`.

You only do this once. ~5–10 minutes.

## 1. Register a Withings developer app
1. Go to the [Withings developer dashboard](https://developer.withings.com/dashboard/welcome)
   and sign in with a normal Withings account.
2. Create an application for the **Public Cloud / Health Data API**.
3. Note your **Client ID** and **Client Secret**.
4. Set the **Callback URL** to your deployed app's address (you'll have it after
   step 2 below), e.g. `https://your-site.netlify.app`. Use the real HTTPS URL, not
   localhost (localhost is capped at 10 users and won't persist well).

## 2. Deploy the app + broker to Netlify
The repo already has `netlify.toml` and the function, so Netlify wires it up
automatically.
1. Create a free [Netlify](https://netlify.com) account.
2. Easiest: push this repo to GitHub and "Import from Git" in Netlify (gives a
   stable URL + auto-deploy on every push). Or drag the project folder to Netlify.
3. After the first deploy you get a URL like `https://your-site.netlify.app`.
   - Put this exact URL as the **Callback URL** back in the Withings dashboard.

## 3. Add your secret to Netlify (never in the app)
In Netlify → Site settings → Environment variables, add:
- `WITHINGS_CLIENT_ID` = your Client ID
- `WITHINGS_CLIENT_SECRET` = your Client Secret

Redeploy so the function picks them up.

## 4. Link it in the app
1. Open the app → **You** tab → **Devices & sync** → *Connect a real Withings account*.
2. Enter your **Client ID** and the **Broker URL** (your Netlify site root, e.g.
   `https://your-site.netlify.app`). These are saved on your device.
3. Tap **Connect Withings** → approve on the Withings screen → you're redirected
   back and it shows **● Connected**.
4. Tap **Sync from Withings** to pull data. Repeat anytime; it only adds new days.

## How it works (so future-you remembers)
- The browser only ever holds the public **Client ID** and the broker URL.
- The broker (`/withings/token`, `/withings/data`) holds the **Secret** and your
  tokens (in Netlify Blobs), refreshes the access token on every sync, and returns
  normalized data. The app maps it to weight/steps/active-minute events.
- It's single-user by design (personal app). Multi-user would key the token store
  per session instead of a fixed key.

## Endpoints (contract)
- `POST {broker}/withings/token`  body `{ code, redirectUri }` → stores tokens.
- `GET  {broker}/withings/data?since=<unixSeconds>` → `{ measures, activity }`.
