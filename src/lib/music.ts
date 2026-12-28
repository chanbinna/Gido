import type { Music } from '../types';

const SPOTIFY = /^(?:https?:\/\/open\.spotify\.com\/(?:intl-[\w-]+\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:](\w+)/;

/** Cleans a pasted link. Gives '' when it is not a link this can open. */
export function musicLink(text: string) {
  const link = text.match(/(?:https?:\/\/|spotify:)\S+/)?.[0] ?? '', s = link.match(SPOTIFY);
  if (s) return `https://open.spotify.com/${s[1]}/${s[2]}`;
  try { return new URL(link).protocol === 'https:' ? link : ''; } catch { return ''; }
}
export const musicName = (url: string) => (SPOTIFY.test(url) ? '스포티파이' : '음악');

/** On Android this goes straight to the Spotify app, or to the website if the app is missing. */
export function musicTarget(url: string) {
  const app = import.meta.env.MODE !== 'claude' && /Android/.test(navigator.userAgent) && SPOTIFY.test(url);
  return app ? { href: `intent://${url.slice(8)}#Intent;scheme=https;package=com.spotify.music;S.browser_fallback_url=${encodeURIComponent(url)};end` }
    : { href: url, target: '_blank', rel: 'noopener' };
}
/** Pages inside Claude may not open links by themselves; there the link on the stopwatch does it. */
export const canAutoOpen = import.meta.env.MODE !== 'claude';
export function playAtStart(music: Music | null) {
  if (canAutoOpen && music?.auto) Object.assign(document.createElement('a'), musicTarget(music.url)).click();
}
