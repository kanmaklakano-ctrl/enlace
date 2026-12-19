// Ranking YouTube search results against a catalogue song: same title,
// same artist, official channel, close length, no remix or live version
// unless the song is one. Pure functions, no browser APIs.

export const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** "Song (feat. X) - Radio Edit" → "Song". */
const baseTitle = (s) =>
  String(s || '')
    .replace(/\s*[([](feat|ft|with|avec|prod)[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+(radio edit|remaster(ed)?( \d{4})?|single version|original mix|version originale)$/i, '')
    .trim();

const mainArtist = (s) => String(s || '').split(/\s*(?:,|&| x | feat\.? | ft\.? )\s*/i)[0];

const UNWANTED = ['live', 'cover', 'karaoke', 'instrumental', 'slowed', 'reverb', 'sped up', 'speed up', '8d', 'nightcore', 'remix', 'reaction', 'extended', '1 hour', '10 hours', 'loop', 'tutorial', 'acoustic', 'concert', 'mashup', 'bass boosted', 'reprise', 'piano', 'teaser', 'trailer', 'shorts'];

/** Higher is better; below 5 the video is probably another song. */
export function scoreCandidate(c, it) {
  const T = ' ' + norm(c.title) + ' ';
  const C = norm(c.channel);
  const title = norm(baseTitle(it.title));
  const artist = norm(mainArtist(it.artist));
  if (!title) return -99;
  const words = title.split(' ').filter((w) => w.length > 1 || /\d/.test(w));
  const found = words.filter((w) => T.includes(' ' + w + ' ')).length / Math.max(1, words.length);
  let s = found * 4;
  if (T.includes(' ' + title + ' ')) s += 2;
  const artistHere = artist && (T.includes(' ' + artist + ' ') || C.includes(artist) || C.replace(/ /g, '').includes(artist.replace(/ /g, '')));
  if (artistHere) s += 3;
  else s -= 1.5;
  if (/ topic$/.test(C)) s += 2; // YouTube's own channel for the official audio
  if (/vevo$/.test(C.replace(/ /g, ''))) s += 1.5;
  if (/ (official|officiel|officielle|clip|audio) /.test(T)) s += 0.8;
  const own = ' ' + norm(it.title + ' ' + (it.version || '')) + ' ';
  for (const w of UNWANTED) {
    if (T.includes(' ' + w + ' ') && !own.includes(' ' + w + ' ')) s -= 2.5;
  }
  if (/ (lyrics|paroles|lyric video) /.test(T)) s -= 0.4;
  const len = Number(c.seconds) || 0;
  const want = Number(it.duration) || 0;
  if (len && want) {
    const d = Math.abs(len - want);
    s += d <= 5 ? 3 : d <= 20 ? 1.8 : d <= 75 ? 0.3 : -3;
  }
  if (len > 1500 || (len && len < 45)) s -= 4;
  return s;
}

export function rank(candidates, it, limit = 3) {
  const seen = new Set();
  return candidates
    .filter((c) => c && /^[\w-]{11}$/.test(c.id) && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ ...c, score: scoreCandidate(c, it) }))
    .filter((c) => c.score >= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** What to type in YouTube's search box for a song. */
export const queryOf = (it) => {
  const v = String(it.version || '').replace(/[()[\]]/g, ' ').trim();
  const keep = /remix|live|acoustic|version|edit|mix/i.test(v) ? v : '';
  return [mainArtist(it.artist), baseTitle(it.title), keep].filter(Boolean).join(' ');
};
