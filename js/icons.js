// Inline icon set (24px grid, drawn with the current text colour).
// The markup below is static and trusted; nothing from playlists is ever placed in it.

const F = 'fill="currentColor" stroke="none"';

const PATHS = {
  home: '<path d="M3.5 10.7 12 3.5l8.5 7.2V19a1.5 1.5 0 0 1-1.5 1.5h-3.8v-5.6H8.8v5.6H5A1.5 1.5 0 0 1 3.5 19z"/>',
  tv: '<rect x="3" y="5" width="18" height="12.5" rx="2.8"/><path d="M8.5 21h7"/>',
  film: '<rect x="3.5" y="4" width="17" height="16" rx="2.8"/><path d="M8 4v16M16 4v16M3.5 9.3H8M3.5 14.7H8M16 9.3h4.5M16 14.7h4.5"/>',
  layers: '<path d="M12 3.5 3.5 8l8.5 4.5L20.5 8 12 3.5z"/><path d="m3.5 12.2 8.5 4.5 8.5-4.5"/><path d="m3.5 16.3 8.5 4.5 8.5-4.5"/>',
  search: '<circle cx="11" cy="11" r="6.8"/><path d="m20 20-4-4"/>',
  sliders: '<path d="M4 6.5h9M17.5 6.5H20M4 12h2.5M11 12h9M4 17.5h7M15.5 17.5H20"/><circle cx="15.3" cy="6.5" r="2.2"/><circle cx="8.7" cy="12" r="2.2"/><circle cx="13.3" cy="17.5" r="2.2"/>',
  star: '<path d="m12 3.6 2.55 5.3 5.75.8-4.2 4 1.02 5.8L12 16.75 6.88 19.5l1.02-5.8-4.2-4 5.75-.8z"/>',
  starFill: `<path d="m12 3.6 2.55 5.3 5.75.8-4.2 4 1.02 5.8L12 16.75 6.88 19.5l1.02-5.8-4.2-4 5.75-.8z" fill="currentColor"/>`,
  play: `<path d="M7.5 5.3v13.4a1 1 0 0 0 1.52.85l10.9-6.7a1 1 0 0 0 0-1.7L9.02 4.45A1 1 0 0 0 7.5 5.3z" ${F}/>`,
  pause: `<rect x="6" y="4.8" width="4.4" height="14.4" rx="1.3" ${F}/><rect x="13.6" y="4.8" width="4.4" height="14.4" rx="1.3" ${F}/>`,
  prev: `<path d="M19 6.4v11.2a.9.9 0 0 1-1.4.74l-8.2-5.6a.9.9 0 0 1 0-1.48l8.2-5.6A.9.9 0 0 1 19 6.4z" ${F}/><path d="M5.5 5.5v13" stroke-width="2.4"/>`,
  next: `<path d="M5 6.4v11.2a.9.9 0 0 0 1.4.74l8.2-5.6a.9.9 0 0 0 0-1.48l-8.2-5.6A.9.9 0 0 0 5 6.4z" ${F}/><path d="M18.5 5.5v13" stroke-width="2.4"/>`,
  back10: `<path d="M12.5 5.5a7.3 7.3 0 1 1-7 5.2"/><path d="M12.8 2.6 9.5 5.5l3.3 2.9"/><text x="12.4" y="15.9" font-size="6.6" font-weight="800" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" ${F}>10</text>`,
  fwd10: `<path d="M11.5 5.5a7.3 7.3 0 1 0 7 5.2"/><path d="M11.2 2.6 14.5 5.5l-3.3 2.9"/><text x="11.6" y="15.9" font-size="6.6" font-weight="800" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" ${F}>10</text>`,
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  chevronUp: '<path d="m6 14.5 6-6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.6 7l.75 12a1.2 1.2 0 0 0 1.2 1.1h6.9a1.2 1.2 0 0 0 1.2-1.1L17.4 7M10.2 11v5.3M13.8 11v5.3"/>',
  refresh: '<path d="M19.5 11A7.6 7.6 0 0 0 6 7.2L4.5 8.8"/><path d="M4.5 4.5v4.3h4.3"/><path d="M4.5 13A7.6 7.6 0 0 0 18 16.8l1.5-1.6"/><path d="M19.5 19.5v-4.3h-4.3"/>',
  airplay: `<path d="M6.5 16.8H5.3A2.3 2.3 0 0 1 3 14.5V6.3A2.3 2.3 0 0 1 5.3 4h13.4A2.3 2.3 0 0 1 21 6.3v8.2a2.3 2.3 0 0 1-2.3 2.3h-1.2"/><path d="m12 13.6 5 6.4H7z" fill="currentColor"/>`,
  pip: `<rect x="3" y="4.8" width="18" height="14.4" rx="2.8"/><rect x="11.4" y="11" width="6.8" height="5.4" rx="1.3" ${F}/>`,
  expand: '<path d="M4 9.2V5.5A1.5 1.5 0 0 1 5.5 4h3.7M14.8 4h3.7A1.5 1.5 0 0 1 20 5.5v3.7M20 14.8v3.7a1.5 1.5 0 0 1-1.5 1.5h-3.7M9.2 20H5.5A1.5 1.5 0 0 1 4 18.5v-3.7"/>',
  rotate: '<rect x="3.5" y="10" width="17" height="10" rx="2.4"/><path d="M7.5 6.2A6.6 6.6 0 0 1 17.6 5"/><path d="M18 2.2v3.2h-3.2"/>',
  more: `<circle cx="5.5" cy="12" r="1.7" ${F}/><circle cx="12" cy="12" r="1.7" ${F}/><circle cx="18.5" cy="12" r="1.7" ${F}/>`,
  list: `<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.6" cy="6.5" r="1.3" ${F}/><circle cx="4.6" cy="12" r="1.3" ${F}/><circle cx="4.6" cy="17.5" r="1.3" ${F}/>`,
  grid: '<rect x="4" y="4" width="6.8" height="6.8" rx="1.9"/><rect x="13.2" y="4" width="6.8" height="6.8" rx="1.9"/><rect x="4" y="13.2" width="6.8" height="6.8" rx="1.9"/><rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.9"/>',
  link: '<path d="M10.2 13.8a4.3 4.3 0 0 0 6.1 0l3-3a4.3 4.3 0 0 0-6.1-6.1l-1.1 1.1"/><path d="M13.8 10.2a4.3 4.3 0 0 0-6.1 0l-3 3a4.3 4.3 0 0 0 6.1 6.1l1.1-1.1"/>',
  key: '<circle cx="8" cy="15.5" r="4.3"/><path d="m11.1 12.4 8.4-8.4M16.2 7.3l2.8 2.8M13.6 9.9l2 2"/>',
  file: '<path d="M13.5 3H7.3A2.3 2.3 0 0 0 5 5.3v13.4A2.3 2.3 0 0 0 7.3 21h9.4a2.3 2.3 0 0 0 2.3-2.3V8.5z"/><path d="M13.5 3v5.5H19"/>',
  check: '<path d="m5 12.8 4.3 4.3L19 7.4"/>',
  alert: '<path d="M12 4.2 3 19.4a.7.7 0 0 0 .6 1.1h16.8a.7.7 0 0 0 .6-1.1z"/><path d="M12 10v4.4M12 17.4v.1"/>',
  info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.5M12 7.6v.1"/>',
  copy: '<rect x="8.6" y="8.6" width="11.4" height="11.4" rx="2.4"/><path d="M5.6 15.4A1.9 1.9 0 0 1 4 13.5V5.9A1.9 1.9 0 0 1 5.9 4h7.6a1.9 1.9 0 0 1 1.9 1.6"/>',
  external: '<path d="M14 4h6v6M20 4l-8.8 8.8"/><path d="M18 14.2v4A1.8 1.8 0 0 1 16.2 20H5.8A1.8 1.8 0 0 1 4 18.2V7.8A1.8 1.8 0 0 1 5.8 6h4"/>',
  volume: `<path d="M4 9.6v4.8h3.4L12 18.6V5.4L7.400 9.6z" fill="currentColor"/><path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.1 6.7a7.600 7.6 0 0 1 0 10.6"/>`,
  mute: `<path d="M4 9.6v4.8h3.4L12 18.6V5.4L7.4 9.6z" fill="currentColor"/><path d="m16 9.6 4.8 4.8M20.800 9.6 16 14.4"/>`,
  aspect: '<rect x="3" y="5.5" width="18" height="13" rx="2.8"/><path d="M8.500 9.8 6.3 12l2.200 2.2M15.500 9.8l2.200 2.2-2.2 2.2"/>',
  share: '<path d="M12 14.5V3.500M8.200 7.2 12 3.4l3.800 3.8"/><path d="M8 10.5H6.800A1.800 1.8 0 0 0 5 12.3v6.400a1.800 1.8 0 0 0 1.8 1.8h10.400a1.800 1.8 0 0 0 1.8-1.8v-6.4a1.800 1.8 0 0 0-1.8-1.8H16"/>',
  edit: '<path d="M4.500 19.5h3.800L19 8.8a2.100 2.1 0 0 0-3-3L5.300 16.5z"/><path d="m14.300 7.5 3 3"/>',
  clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.200 2"/>',
  globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.200 12h17.600M12 3.2a13.500 13.5 0 0 1 0 17.6M12 3.2a13.500 13.5 0 0 0 0 17.6"/>',
  signal: `<circle cx="12" cy="12" r="2" ${F}/><path d="M8 16a5.650 5.65 0 0 1 0-8M16 8a5.650 5.65 0 0 1 0 8M5.200 18.8a9.600 9.6 0 0 1 0-13.6M18.800 5.2a9.600 9.6 0 0 1 0 13.6"/>`,
  eye: '<path d="M2.800 12S6.200 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.9"/>',
  eyeOff: '<path d="M2.800 12S6.200 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.9"/><path d="m4.500 4.5 15 15"/>',
  download: '<path d="M12 4v10.500M7.700 10.4 12 14.7l4.300-4.3M5 19.5h14"/>',
  sparkle: '<path d="M12 3.5 13.7 9a2 2 0 0 0 1.3 1.3l5.500 1.7-5.5 1.7a2 2 0 0 0-1.3 1.3L12 20.5 10.3 15A2 2 0 0 0 9 13.7L3.500 12 9 10.3A2 2 0 0 0 10.3 9z"/>',
  history: '<path d="M4.200 12A7.800 7.8 0 1 0 6.6 6.4L4.200 8.7"/><path d="M4.200 4.4v4.300h4.300M12 8v4.300l3 1.8"/>',
  captions: '<rect x="3" y="5" width="18" height="14" rx="2.8"/><path d="M7 14.3h4M14 14.3h3M7 10.6h2.200M12.200 10.6H17"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.500 18.3h3"/>',
  addSquare: '<rect x="4" y="4" width="16" height="16" rx="3.8"/><path d="M12 8.5v7M8.500 12h7"/>',
  bolt: '<path d="M13 3 5.5 13.5H11l-1 7.5 7.5-10.5H12z"/>',
  moon: '<path d="M19.500 14.2A7.800 7.8 0 0 1 9.8 4.5a7.800 7.8 0 1 0 9.7 9.7z"/>',
  wifiOff: '<path d="M4 4l16 16M8.600 14.5a5 5 0 0 1 5.2-.900M5.300 11.2a9.800 9.8 0 0 1 3.3-2M12 7.5a9.800 9.8 0 0 1 6.7 3.7"/><circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
  shield: '<path d="M12 3.2 5 5.8v5.700c0 4.4 2.9 7.6 7 9.3 4.1-1.7 7-4.9 7-9.3V5.800z"/><path d="m9 12 2.2 2.2L15.200 10"/>',
  filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  sort: '<path d="M7 5v14M3.800 15.8 7 19l3.200-3.2M17 19V5M13.800 8.2 17 5l3.200 3.2"/>',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

export function icon(name, cls) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = PATHS[name] || '';
  return svg;
}

export const hasIcon = (name) => name in PATHS;

/** The app mark: a play shape cut by two flowing lines. */
export function logoMark(cls, id = 'lm') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('class', 'logo-mark' + (cls ? ' ' + cls : ''));
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    `<defs><linearGradient id="${id}-g" x1="12" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFC857"/><stop offset=".5" stop-color="#FF6B4A"/><stop offset="1" stop-color="#E5318A"/></linearGradient>` +
    `<mask id="${id}-m" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><path d="M21 13.500v37a3.500 3.500 0 0 0 5.300 3L55 35a3.500 3.500 0 0 0 0-6L26.300 10.500a3.500 3.500 0 0 0-5.300 3z" fill="#fff"/><path d="M6 25.500c12-5 22 4 34-.500s16-3 20-1.500" fill="none" stroke="#000" stroke-width="3.400" stroke-linecap="round"/><path d="M6 39c12-5 22 4 34-.500s16-3 20-1.500" fill="none" stroke="#000" stroke-width="3.400" stroke-linecap="round"/></mask></defs>` +
    `<rect width="64" height="64" fill="url(#${id}-g)" mask="url(#${id}-m)"/>`;
  return svg;
}
