import { useEffect, useState } from 'react';
import { getVideo, setVideo } from '../storage/repo';
import { parseYouTube, searchUrl } from './video';
import type { Modality } from './types';

/**
 * Self-contained per-exercise video. Shows a curated/saved embed if available,
 * otherwise a YouTube search link plus a box to paste & save your own video.
 * `prominent` = video_follow exercises where the video IS the workout.
 */
export function VideoBlock({
  exerciseId,
  name,
  formVideoUrl,
  prominent = false,
}: {
  exerciseId: string;
  name: string;
  modality?: Modality;
  formVideoUrl?: string;
  prominent?: boolean;
}) {
  const [saved, setSaved] = useState<string | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [show, setShow] = useState(prominent);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    (async () => {
      setSaved(await getVideo(exerciseId));
      setLoaded(true);
    })();
  }, [exerciseId]);

  const effective = saved ?? formVideoUrl;
  const parsed = effective ? parseYouTube(effective) : null;

  async function save() {
    const p = parseYouTube(input);
    if (!p) {
      setError('Please paste a valid YouTube link.');
      return;
    }
    await setVideo(exerciseId, p.watchUrl);
    setSaved(p.watchUrl);
    setInput('');
    setError('');
    setEditing(false);
    setShow(true);
  }

  if (!loaded) return null;

  return (
    <div style={{ marginTop: 8 }}>
      {parsed ? (
        <>
          {!prominent && (
            <button className="chip" onClick={() => setShow((v) => !v)}>
              {show ? 'Hide video' : '▶ How to do it'}
            </button>
          )}
          {show && (
            <div style={{ marginTop: 8, borderRadius: 8, overflow: 'hidden' }}>
              <iframe
                width="100%"
                height={prominent ? 220 : 180}
                src={parsed.embedUrl}
                title={`${name} video`}
                allow="accelerometer; encrypted-media; picture-in-picture"
                allowFullScreen
                style={{ border: 0, display: 'block' }}
              />
            </div>
          )}
          {!editing && (
            <button className="chip" style={{ marginTop: 6 }} onClick={() => setEditing(true)}>
              Use a different video
            </button>
          )}
        </>
      ) : (
        <div className="muted">
          No saved video yet.{' '}
          <a href={searchUrl(name)} target="_blank" rel="noreferrer">Find one on YouTube</a>, then paste it below.
        </div>
      )}

      {(editing || !parsed) && (
        <div style={{ marginTop: 8 }}>
          <input
            type="url"
            placeholder="Paste a YouTube link to save"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{ width: '70%' }}
          />
          <button className="chip active-chip" style={{ marginLeft: 8 }} onClick={save}>Save</button>
          {error && <div className="d" style={{ color: 'var(--accent)', marginTop: 4 }}>{error}</div>}
        </div>
      )}
    </div>
  );
}
