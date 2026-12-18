// Built-in source of free, legal live channels.
//
// "Free-TV" (github.com/Free-TV/IPTV) is a community list restricted to
// channels that broadcasters themselves provide for free (no paid channels).
// The list is read at each refresh so it stays up to date; entries a web app
// cannot play are left out.

export const FREE_ID = 'free';
export const FREE_URL = 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8';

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

/** Keep what a web app can play, tidy the names and put the most relevant countries first. */
export function cleanFreeContent(content, { lang = 'fr', https = true } = {}) {
  const live = [];
  for (const it of content.live || []) {
    const url = String(it.url || '');
    if (NOT_PLAYABLE.test(url)) continue;
    if (https && /^http:\/\//i.test(url)) continue;
    if (!/^https?:\/\//i.test(url)) continue;
    if (/Ⓖ|Ⓨ/.test(it.name)) continue;
    if (/^VOD\b/i.test(it.cid || '')) continue;
    live.push({ ...it, name: it.name.replace(MARKS, ' ').replace(/\s{2,}/g, ' ').trim() });
  }
  const present = new Set(live.map((x) => x.cid));
  const cats = Array.from(present)
    .sort((a, b) => rank(a, lang) - rank(b, lang) || a.localeCompare(b))
    .map((id) => ({ id, name: lang === 'fr' ? FR_NAMES[id] || id : id === '日本 / Japan' ? 'Japan' : id }));
  const order = new Map(cats.map((c, i) => [c.id, i]));
  live.sort((a, b) => order.get(a.cid) - order.get(b.cid));
  return { live, vod: [], series: [], cats: { live: cats, vod: [], series: [] } };
}
