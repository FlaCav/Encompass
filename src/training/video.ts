// YouTube URL helpers. We never fabricate video URLs; we either embed a real one
// the user/library provides, or link to a YouTube *search* (always valid).

export interface ParsedVideo {
  id: string;
  embedUrl: string; // for <iframe>
  watchUrl: string; // for a normal link
}

/** Parse a YouTube watch/short/embed/youtu.be URL into an embeddable form, or null. */
export function parseYouTube(url: string): ParsedVideo | null {
  if (!url) return null;
  let id = '';
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      id = u.pathname.slice(1);
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') ?? '';
      else if (u.pathname.startsWith('/embed/')) id = u.pathname.split('/')[2] ?? '';
      else if (u.pathname.startsWith('/shorts/')) id = u.pathname.split('/')[2] ?? '';
    }
  } catch {
    return null;
  }
  if (!/^[A-Za-z0-9_-]{6,}$/.test(id)) return null;
  return {
    id,
    embedUrl: `https://www.youtube.com/embed/${id}`,
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

/** Fallback "how to" search link for an exercise (always valid, never hallucinated). */
export function searchUrl(name: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`;
}
