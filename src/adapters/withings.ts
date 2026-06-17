import type { BiometricsSource, NormalizedReading } from './biometrics';

/**
 * Withings adapter. Withings is cloud-native (OAuth 2.0 Public Health Data API),
 * so data is read server-side — this sidesteps the unreliable Strava sync.
 * Docs: https://developer.withings.com/
 *
 * IMPORTANT (local-first reality): a browser-only PWA cannot safely hold the
 * Withings *client secret*, which the token exchange requires. So the live flow
 * needs a tiny serverless "token broker" that holds the secret and proxies the
 * Withings API. This adapter:
 *   - builds the user-facing OAuth authorize URL (public client_id only),
 *   - fetches normalized data through the broker when configured,
 *   - falls back to deterministic MOCK data when not configured, so the feature
 *     is usable today with zero setup.
 */

const WITHINGS_AUTHORIZE = 'https://account.withings.com/oauth2_user/authorize2';
const SCOPE = 'user.metrics,user.activity';
const WEIGHT_MEASURE_TYPE = 1;

export interface WithingsConfig {
  clientId?: string;
  brokerBaseUrl?: string; // serverless proxy that holds the client secret
  accessToken?: string; // optional: if the broker returns one to the client
}

/** Build the OAuth authorize URL the user is sent to (no secret involved). */
export function authorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: SCOPE,
    redirect_uri: redirectUri,
    state,
  });
  return `${WITHINGS_AUTHORIZE}?${q.toString()}`;
}

// ---- Withings response shapes (minimal) ----
export interface WithingsMeasure { value: number; type: number; unit: number }
export interface WithingsMeasureGroup { date: number; measures: WithingsMeasure[] }
export interface WithingsMeasuresResponse { body?: { measuregrps?: WithingsMeasureGroup[] } }

export interface WithingsActivity {
  date: string; // 'YYYY-MM-DD'
  steps?: number;
  soft?: number; moderate?: number; intense?: number; // seconds
}
export interface WithingsActivityResponse { body?: { activities?: WithingsActivity[] } }

/** Map a getmeas response to normalized weight readings (value * 10^unit kg). */
export function mapMeasures(res: WithingsMeasuresResponse): NormalizedReading[] {
  const out: NormalizedReading[] = [];
  for (const grp of res.body?.measuregrps ?? []) {
    for (const m of grp.measures) {
      if (m.type === WEIGHT_MEASURE_TYPE) {
        out.push({ source: 'withings', type: 'weight', value: m.value * 10 ** m.unit, unit: 'kg', ts: grp.date * 1000 });
      }
    }
  }
  return out;
}

/** Map a getactivity response to normalized steps + active-minute readings. */
export function mapActivity(res: WithingsActivityResponse): NormalizedReading[] {
  const out: NormalizedReading[] = [];
  for (const a of res.body?.activities ?? []) {
    const ts = new Date(`${a.date}T00:00:00`).getTime();
    if (typeof a.steps === 'number') {
      out.push({ source: 'withings', type: 'steps', value: a.steps, unit: 'count', ts });
    }
    const activeSec = (a.soft ?? 0) + (a.moderate ?? 0) + (a.intense ?? 0);
    if (activeSec > 0) {
      out.push({ source: 'withings', type: 'active_min', value: Math.round(activeSec / 60), unit: 'min', ts });
    }
  }
  return out;
}

function mockReadings(sinceTs: number): NormalizedReading[] {
  const day = 24 * 60 * 60 * 1000;
  const out: NormalizedReading[] = [];
  for (let i = 13; i >= 0; i--) {
    const ts = new Date(new Date(Date.now() - i * day).setHours(8, 0, 0, 0)).getTime();
    if (ts < sinceTs) continue;
    out.push({ source: 'withings', type: 'weight', value: 82 - (13 - i) * 0.08, unit: 'kg', ts });
    out.push({ source: 'withings', type: 'steps', value: 7000 + (i % 3) * 850, unit: 'count', ts });
  }
  return out;
}

export class WithingsAdapter implements BiometricsSource {
  readonly name = 'withings';
  constructor(private config: WithingsConfig = {}) {}

  get isMock(): boolean {
    return !this.config.brokerBaseUrl && !this.config.accessToken;
  }

  async fetchSince(sinceTs: number): Promise<NormalizedReading[]> {
    if (this.isMock) return mockReadings(sinceTs);

    const base = this.config.brokerBaseUrl;
    if (!base) {
      throw new Error('Withings: brokerBaseUrl required for live sync (client secret must stay server-side).');
    }
    // Broker proxies Withings and returns { measures, activity } already auth'd.
    const headers: Record<string, string> = {};
    if (this.config.accessToken) headers.Authorization = `Bearer ${this.config.accessToken}`;
    const res = await fetch(`${base.replace(/\/$/, '')}/withings/data?since=${Math.floor(sinceTs / 1000)}`, { headers });
    if (!res.ok) throw new Error(`Withings broker error ${res.status}`);
    const json = (await res.json()) as { measures?: WithingsMeasuresResponse; activity?: WithingsActivityResponse };
    return [...mapMeasures(json.measures ?? {}), ...mapActivity(json.activity ?? {})];
  }
}
