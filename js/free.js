// Built-in source of free, legal live channels.
//
// "Free-TV" (github.com/Free-TV/IPTV) is a community list restricted to
// channels that broadcasters themselves provide for free (no paid channels).
// The list is read at each refresh so it stays up to date; entries a web app
// cannot play are left out.

export const FREE_ID = 'free';
export const FREE_URL = 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8';

const IPTV_ORG = 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/';

/**
 * Bouquets of free, legal channels. Each becomes its own source, so that it can
 * be hidden or removed in Settings. The platform bouquets (Pluto TV, Samsung TV
 * Plus, Rakuten TV) are free ad-supported services carried by large CDNs:
 * they start fast and rarely buffer.
 */
export const PACKS = [
  { id: 'free-ma', url: IPTV_ORG + 'ma.m3u', label: 'free.pack.ma', group: 'Maroc', hosts: /(easybroadcast\.io|infomaniak\.com|cdn-redge\.media|cloudfront\.net|snrt\.ma|2m\.ma)$/i },
  { id: 'free', url: FREE_URL, label: 'free.pack.world' },
  { id: 'free-pluto-fr', url: IPTV_ORG + 'fr_pluto.m3u', label: 'free.pack.plutoFr', group: 'Pluto TV France' },
  { id: 'free-rakuten-fr', url: IPTV_ORG + 'fr_rakuten.m3u', label: 'free.pack.rakutenFr', group: 'Rakuten TV France' },
  { id: 'free-pluto-uk', url: IPTV_ORG + 'uk_pluto.m3u', label: 'free.pack.plutoUk', group: 'Pluto TV UK' },
  { id: 'free-samsung-uk', url: IPTV_ORG + 'uk_samsung.m3u', label: 'free.pack.samsungUk', group: 'Samsung TV Plus UK' },
  { id: 'free-pluto-us', url: IPTV_ORG + 'us_pluto.m3u', label: 'free.pack.plutoUs', group: 'Pluto TV USA' },
  { id: 'free-samsung-us', url: IPTV_ORG + 'us_samsung.m3u', label: 'free.pack.samsungUs', group: 'Samsung TV Plus USA' },
  { id: 'free-pluto-es', url: IPTV_ORG + 'es_pluto.m3u', label: 'free.pack.plutoEs', group: 'Pluto TV España' },
  { id: 'free-pluto-it', url: IPTV_ORG + 'it_pluto.m3u', label: 'free.pack.plutoIt', group: 'Pluto TV Italia' },
];

export const packOf = (id) => PACKS.find((p) => p.id === id) || null;

const NOT_PLAYABLE = /(youtube\.com|youtu\.be|dailymotion\.com|twitch\.tv|facebook\.com)\//i;
// Ⓖ geo-blocked (outside its country), Ⓨ YouTube, Ⓢ standard definition.
const MARKS = /\s*[ⒼⓎⓈⓂⓋ]\s*/g;

const ARABIC = ['News (AR)', 'Documentaries (AR)', 'Morocco', 'Algeria', 'Tunisia', 'Egypt', 'Saudi Arabia', 'United Arab Emirates', 'Qatar', 'Lebanon', 'Iraq', 'Kuwait', 'Bahrain', 'Oman', 'Jordan', 'Syria', 'Libya', 'Palestine', 'Yemen', 'Somalia'];
const FRENCH = ['France', 'Belgium', 'Switzerland', 'Luxembourg', 'Monaco', 'Canada'];
const GLOBAL = ['News', 'Business', 'Weather', 'Music (EN)', 'Documentaries (EN)'];

const FR_NAMES = {
  'News': 'Info internationale', 'News (AR)': 'Info en arabe', 'News (ES)': 'Info en espagnol', 'Business': 'Économie', 'Weather': 'Météo',
  'Music (EN)': 'Musique', 'Documentaries (EN)': 'Documentaires', 'Documentaries (AR)': 'Documentaires en arabe',
  'Morocco': 'Maroc', 'Algeria': 'Algérie', 'Tunisia': 'Tunisie', 'Egypt': 'Égypte', 'Saudi Arabia': 'Arabie saoudite', 'United Arab Emirates': 'Émirats arabes unis',
  'Qatar': 'Qatar', 'Lebanon': 'Liban', 'Iraq': 'Irak', 'Kuwait': 'Koweït', 'Jordan': 'Jordanie', 'Syria': 'Syrie', 'Libya': 'Libye', 'Somalia': 'Somalie',
  'France': 'France', 'Belgium': 'Belgique', 'Switzerland': 'Suisse', 'Luxembourg': 'Luxembourg', 'Monaco': 'Monaco', 'Canada': 'Canada',
  'Spain': 'Espagne', 'Italy': 'Italie', 'Germany': 'Allemagne', 'UK': 'Royaume-Uni', 'USA': 'États-Unis', 'Portugal': 'Portugal', 'Turkey': 'Turquie',
  'Netherlands': 'Pays-Bas', 'Greece': 'Grèce', 'Poland': 'Pologne', 'Russia': 'Russie', 'Ukraine': 'Ukraine', 'India': 'Inde', 'China': 'Chine',
  'Brazil': 'Brésil', 'Mexico': 'Mexique', 'Argentina': 'Argentine', 'Chile': 'Chili', 'Ireland': 'Irlande', 'Austria': 'Autriche', 'Sweden': 'Suède',
  'Norway': 'Norvège', 'Denmark': 'Danemark', 'Finland': 'Finlande', 'Iran': 'Iran', 'Israel': 'Israël', 'Nigeria': 'Nigéria', 'Kenya': 'Kenya',
  'Australia': 'Australie', 'Korea': 'Corée', 'Japan': 'Japon', '日本 / Japan': 'Japon', 'Romania': 'Roumanie', 'Hungary': 'Hongrie', 'Croatia': 'Croatie',
  'Czech Republic': 'Tchéquie', 'Serbia': 'Serbie', 'Albania': 'Albanie', 'Bulgaria': 'Bulgarie', 'Cyprus': 'Chypre', 'Malta': 'Malte',
};

function rank(group, lang) {
  const first = lang === 'ar' ? [ARABIC, FRENCH, GLOBAL] : lang === 'en' ? [GLOBAL, FRENCH, ARABIC] : [FRENCH, ARABIC, GLOBAL];
  for (let i = 0; i < first.length; i++) {
    const j = first[i].indexOf(group);
    if (j !== -1) return i * 100 + j;
  }
  return 1000;
}

const hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
};

/** Keep what a web app can play, tidy the names and put the most relevant countries first. */
export function cleanFreeContent(content, { lang = 'fr', https = true, pack } = {}) {
  const live = [];
  const seen = new Set();
  const all = [...(content.live || []), ...(content.vod || [])];
  for (const it of all) {
    const url = String(it.url || '');
    if (NOT_PLAYABLE.test(url)) continue;
    if (https && /^http:\/\//i.test(url)) continue;
    if (!/^https?:\/\//i.test(url)) continue;
    if (/Ⓖ|Ⓨ/.test(it.name)) continue;
    if (/^VOD\b/i.test(it.cid || '')) continue;
    // Only the broadcasters' own servers, where a bouquet names them.
    if (pack && pack.hosts && !pack.hosts.test(hostOf(url))) continue;
    const name = it.name
      .replace(MARKS, ' ')
      .replace(/\s*\((\d{3,4}p|DVR|Geo-blocked|Not 24\/7)\)/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    // One entry per channel (lists sometimes carry backup or DVR copies).
    const dedupe = name.toLowerCase();
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    live.push({ ...it, name, cid: pack && pack.group ? pack.group : it.cid });
  }
  const present = new Set(live.map((x) => x.cid));
  const cats = Array.from(present)
    .sort((a, b) => rank(a, lang) - rank(b, lang) || a.localeCompare(b))
    .map((id) => ({ id, name: lang === 'fr' ? FR_NAMES[id] || id : id === '日本 / Japan' ? 'Japan' : id }));
  const order = new Map(cats.map((c, i) => [c.id, i]));
  live.sort((a, b) => order.get(a.cid) - order.get(b.cid));
  return { live, vod: [], series: [], cats: { live: cats, vod: [], series: [] } };
}
