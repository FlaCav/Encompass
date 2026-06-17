// Withings token broker — Netlify Function (v2).
// Holds the client secret server-side and proxies the Withings API, so the
// browser PWA never sees the secret or refresh token. Single-user (personal).
//
// Endpoints (see config.path below):
//   POST /withings/token  { code, redirectUri }  -> exchanges OAuth code, stores tokens
//   GET  /withings/data?since=<unixSeconds>      -> returns { measures, activity }
//
// Required env vars (set in Netlify dashboard → Site settings → Environment):
//   WITHINGS_CLIENT_ID, WITHINGS_CLIENT_SECRET
//
// Token storage uses Netlify Blobs (zero-config on Netlify).

import { getStore } from '@netlify/blobs';

const WB = 'https://wbsapi.withings.net';
const TOKEN_KEY = 'tokens'; // single-user store key

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'content-type,authorization',
    'content-type': 'application/json',
  };
}

async function postForm(url, params) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  return res.json();
}

async function exchangeCode(code, redirectUri) {
  const json = await postForm(`${WB}/v2/oauth2`, {
    action: 'requesttoken',
    grant_type: 'authorization_code',
    client_id: process.env.WITHINGS_CLIENT_ID,
    client_secret: process.env.WITHINGS_CLIENT_SECRET,
    code,
    redirect_uri: redirectUri,
  });
  if (json.status !== 0) throw new Error(`Withings token error ${json.status}: ${json.error ?? ''}`);
  return json.body; // { userid, access_token, refresh_token, expires_in, ... }
}

async function refresh(refreshToken) {
  const json = await postForm(`${WB}/v2/oauth2`, {
    action: 'requesttoken',
    grant_type: 'refresh_token',
    client_id: process.env.WITHINGS_CLIENT_ID,
    client_secret: process.env.WITHINGS_CLIENT_SECRET,
    refresh_token: refreshToken,
  });
  if (json.status !== 0) throw new Error(`Withings refresh error ${json.status}`);
  return json.body;
}

/** Always refresh before fetching so we never hit an expired access token. */
async function freshAccessToken(store) {
  const tokens = await store.get(TOKEN_KEY, { type: 'json' });
  if (!tokens?.refresh_token) throw new Error('not_linked');
  const body = await refresh(tokens.refresh_token);
  const updated = {
    userid: body.userid ?? tokens.userid,
    access_token: body.access_token,
    refresh_token: body.refresh_token ?? tokens.refresh_token, // Withings rotates these
    expires_at: Date.now() + (body.expires_in ?? 0) * 1000,
  };
  await store.setJSON(TOKEN_KEY, updated);
  return updated.access_token;
}

function ymd(unixSeconds) {
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
}

export default async (req) => {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  const headers = cors(origin);

  if (req.method === 'OPTIONS') return new Response('', { headers });

  if (!process.env.WITHINGS_CLIENT_ID || !process.env.WITHINGS_CLIENT_SECRET) {
    return new Response(JSON.stringify({ error: 'Broker missing WITHINGS_CLIENT_ID / WITHINGS_CLIENT_SECRET' }), { status: 500, headers });
  }

  const store = getStore('withings');

  try {
    // ---- POST /withings/token ----
    if (url.pathname.endsWith('/token')) {
      const { code, redirectUri } = await req.json();
      if (!code || !redirectUri) return new Response(JSON.stringify({ error: 'missing code/redirectUri' }), { status: 400, headers });
      const body = await exchangeCode(code, redirectUri);
      await store.setJSON(TOKEN_KEY, {
        userid: body.userid,
        access_token: body.access_token,
        refresh_token: body.refresh_token,
        expires_at: Date.now() + (body.expires_in ?? 0) * 1000,
      });
      return new Response(JSON.stringify({ ok: true }), { headers });
    }

    // ---- GET /withings/data?since= ----
    if (url.pathname.endsWith('/data')) {
      const since = Number(url.searchParams.get('since')) || Math.floor(Date.now() / 1000) - 30 * 86400;
      const token = await freshAccessToken(store);
      const auth = { Authorization: `Bearer ${token}` };

      const measures = await fetch(`${WB}/measure`, {
        method: 'POST', headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ action: 'getmeas', meastype: '1', category: '1', startdate: String(since), enddate: String(Math.floor(Date.now() / 1000)) }).toString(),
      }).then((r) => r.json());

      const activity = await fetch(`${WB}/v2/measure`, {
        method: 'POST', headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ action: 'getactivity', startdateymd: ymd(since), enddateymd: ymd(Math.floor(Date.now() / 1000)) }).toString(),
      }).then((r) => r.json());

      return new Response(JSON.stringify({ measures, activity }), { headers });
    }

    return new Response(JSON.stringify({ error: 'unknown endpoint' }), { status: 404, headers });
  } catch (e) {
    const msg = e?.message === 'not_linked' ? 'Withings not linked yet — connect first.' : String(e?.message ?? e);
    return new Response(JSON.stringify({ error: msg }), { status: 400, headers });
  }
};

export const config = { path: ['/withings/token', '/withings/data'] };
