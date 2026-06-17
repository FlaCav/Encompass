import { useEffect, useState } from 'react';
import { getMeta, setMeta } from '../storage/repo';
import { authorizeUrl, WithingsAdapter, type WithingsConfig } from './withings';
import { syncBiometrics } from './sync';

const CONFIG_KEY = 'withingsConfig';
const CONNECTED_KEY = 'withingsConnected';

/** Connect & sync wearables. Demo sync works today; live sync uses the token broker. */
export function DevicesSync({ onSynced }: { onSynced: () => Promise<void> }) {
  const [cfg, setCfg] = useState<WithingsConfig>({});
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [showConnect, setShowConnect] = useState(false);

  useEffect(() => {
    (async () => {
      setCfg((await getMeta<WithingsConfig>(CONFIG_KEY)) ?? {});
      setConnected(!!(await getMeta<boolean>(CONNECTED_KEY)));
    })();
  }, []);

  async function run(source: WithingsAdapter, kind: string) {
    setBusy(true);
    setMsg('');
    try {
      const { added, fetched } = await syncBiometrics(source);
      await onSynced();
      setMsg(`${kind}: added ${added} new of ${fetched} readings. Today's trend now has data.`);
    } catch (e) {
      setMsg(`Sync failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function saveCfg(next: WithingsConfig) {
    setCfg(next);
    await setMeta(CONFIG_KEY, next);
  }

  function connect() {
    if (!cfg.clientId || !cfg.brokerBaseUrl) {
      setMsg('Enter your Withings Client ID and Broker URL first.');
      return;
    }
    // Redirect back to this app; the broker exchanges the code for tokens.
    window.location.href = authorizeUrl(cfg.clientId, window.location.origin, 'encompass');
  }

  return (
    <div className="card">
      <h2>Devices &amp; sync</h2>
      {msg && <div className="flag"><div className="d">{msg}</div></div>}

      <p className="muted">
        Pull weight, steps and heart rate from Withings to power measured TDEE instead of the
        formula estimate.
      </p>

      <button className="btn-primary" disabled={busy} onClick={() => run(new WithingsAdapter({}), 'Demo sync')}>
        {busy ? 'Syncing…' : 'Try demo sync'}
      </button>

      <div style={{ marginTop: 14 }}>
        <button className="chip" onClick={() => setShowConnect((v) => !v)}>
          {showConnect ? 'Hide' : 'Connect a real Withings account'}
        </button>
        {connected && <span className="muted" style={{ marginLeft: 10, color: 'var(--c-pro)' }}>● Connected</span>}
      </div>

      {showConnect && (
        <div style={{ marginTop: 10 }}>
          <p className="muted">
            Set your Client ID and the broker URL (your deployed Netlify site), connect once, then sync.
            See <code>docs/BROKER.md</code> for the 5-minute setup.
          </p>
          <div className="stat-row"><span className="muted">Client ID</span>
            <input type="text" value={cfg.clientId ?? ''} style={{ width: '55%' }}
              onChange={(e) => saveCfg({ ...cfg, clientId: e.target.value })} /></div>
          <div className="stat-row"><span className="muted">Broker URL</span>
            <input type="text" value={cfg.brokerBaseUrl ?? ''} style={{ width: '55%' }} placeholder="https://your-site.netlify.app"
              onChange={(e) => saveCfg({ ...cfg, brokerBaseUrl: e.target.value })} /></div>
          <div style={{ display: 'flex', gap: 10, marginTop: 12, alignItems: 'center' }}>
            <button className="chip" onClick={connect}>{connected ? 'Reconnect' : 'Connect Withings'}</button>
            <button
              className="btn-primary"
              disabled={busy || !cfg.brokerBaseUrl}
              onClick={() => run(new WithingsAdapter(cfg), 'Withings sync')}
            >
              Sync from Withings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
