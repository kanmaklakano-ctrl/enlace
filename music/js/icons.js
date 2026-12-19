// Inline icon set (24px grid, drawn with the current text colour).
// Static, trusted markup: nothing from the network is ever placed in it.

const F = 'fill="currentColor" stroke="none"';

const PATHS = {
  home: '<path d="M3.5 10.7 12 3.5l8.5 7.2V19a1.5 1.5 0 0 1-1.5 1.5h-3.8v-5.6H8.8v5.6H5A1.5 1.5 0 0 1 3.5 19z"/>',
  search: '<circle cx="11" cy="11" r="6.8"/><path d="m20 20-4-4"/>',
  radio: '<rect x="3" y="8" width="18" height="12.5" rx="2.6"/><path d="M7.5 8 16 3.5"/><circle cx="15.5" cy="14.2" r="2.6"/><path d="M6.5 12h4M6.5 15h4M6.5 18h4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  library: '<path d="M4.5 4v16M9 4v16"/><path d="m13.2 4.6 3.9-1 4 15.5-3.9 1z"/>',
  music: '<path d="M9 18V5.5l11-2v12.2"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="17.5" cy="15.7" r="2.6"/>',
  heart: '<path d="M12 20.3s-7.8-4.6-7.8-10.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.8 2.7c0 5.8-7.8 10.4-7.8 10.4z"/>',
  heartFill: '<path d="M12 20.3s-7.8-4.6-7.8-10.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.8 2.7c0 5.8-7.8 10.4-7.8 10.4z" fill="currentColor"/>',
  play: `<path d="M7.5 5.3v13.4a1 1 0 0 0 1.52.85l10.9-6.7a1 1 0 0 0 0-1.7L9.02 4.45A1 1 0 0 0 7.5 5.3z" ${F}/>`,
  pause: `<rect x="6" y="4.8" width="4.4" height="14.4" rx="1.3" ${F}/><rect x="13.6" y="4.8" width="4.4" height="14.4" rx="1.3" ${F}/>`,
  prev: `<path d="M19 6.4v11.2a.9.9 0 0 1-1.4.74l-8.2-5.6a.9.9 0 0 1 0-1.48l8.2-5.6A.9.9 0 0 1 19 6.4z" ${F}/><path d="M5.5 5.5v13" stroke-width="2.4"/>`,
  next: `<path d="M5 6.4v11.2a.9.9 0 0 0 1.4.74l8.2-5.6a.9.9 0 0 0 0-1.48l-8.2-5.6A.9.9 0 0 0 5 6.4z" ${F}/><path d="M18.5 5.5v13" stroke-width="2.4"/>`,
  back15: `<path d="M12.5 5.5a7.3 7.3 0 1 1-7 5.2"/><path d="M12.8 2.6 9.5 5.5l3.3 2.9"/><text x="12.4" y="15.9" font-size="6.6" font-weight="800" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" ${F}>15</text>`,
  fwd30: `<path d="M11.5 5.5a7.3 7.3 0 1 0 7 5.2"/><path d="M11.2 2.6 14.5 5.5l-3.3 2.9"/><text x="11.6" y="15.9" font-size="6.6" font-weight="800" text-anchor="middle" font-family="-apple-system,system-ui,sans-serif" ${F}>30</text>`,
  shuffle: '<path d="M3.5 7h3.2c2.4 0 3.8 1.2 5.3 5s2.9 5 5.3 5h3.2M17.5 4l3 3-3 3M17.5 14l3 3-3 3M3.5 17h3.2c1.3 0 2.3-.4 3.1-1.2M14 8.2c.8-.8 1.8-1.2 3.3-1.2h3.2"/>',
  repeat: '<path d="M17 3.5 20 6.5l-3 3"/><path d="M4 11.5v-1A4 4 0 0 1 8 6.5h12"/><path d="M7 20.5 4 17.5l3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>',
  repeatOne: '<path d="M17 3.5 20 6.5l-3 3"/><path d="M4 11.5v-1A4 4 0 0 1 8 6.5h12"/><path d="M7 20.5 4 17.5l3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/><path d="M11 10.6 12.5 9.8v5" stroke-width="1.7"/>',
  queue: `<path d="M4 6h12M4 11h12M4 16h7"/><path d="M15.5 14.5v6l4.5-3z" ${F}/>`,
  timer: '<circle cx="12" cy="13" r="7.6"/><path d="M12 9v4.2l2.6 1.6M9.5 2.8h5"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: `<circle cx="5.5" cy="12" r="1.7" ${F}/><circle cx="12" cy="12" r="1.7" ${F}/><circle cx="18.5" cy="12" r="1.7" ${F}/>`,
  trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.6 7l.75 12a1.2 1.2 0 0 0 1.2 1.1h6.9a1.2 1.2 0 0 0 1.2-1.1L17.4 7M10.2 11v5.3M13.8 11v5.3"/>',
  edit: '<path d="M4.5 19.5h3.8L19 8.8a2.1 2.1 0 0 0-3-3L5.3 16.5z"/><path d="m14.3 7.5 3 3"/>',
  check: '<path d="m5 12.8 4.3 4.3L19 7.4"/>',
  alert: '<path d="M12 4.2 3 19.4a.7.7 0 0 0 .6 1.1h16.8a.7.7 0 0 0 .6-1.1z"/><path d="M12 10v4.4M12 17.4v.1"/>',
  info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.5M12 7.6v.1"/>',
  copy: '<rect x="8.6" y="8.6" width="11.4" height="11.4" rx="2.4"/><path d="M5.6 15.4A1.9 1.9 0 0 1 4 13.5V5.9A1.9 1.9 0 0 1 5.9 4h7.6a1.9 1.9 0 0 1 1.9 1.6"/>',
  external: '<path d="M14 4h6v6M20 4l-8.8 8.8"/><path d="M18 14.2v4A1.8 1.8 0 0 1 16.2 20H5.8A1.8 1.8 0 0 1 4 18.2V7.8A1.8 1.8 0 0 1 5.8 6h4"/>',
  share: '<path d="M12 14.5V3.5M8.2 7.2 12 3.4l3.8 3.8"/><path d="M8 10.5H6.8A1.8 1.8 0 0 0 5 12.3v6.4a1.8 1.8 0 0 0 1.8 1.8h10.4a1.8 1.8 0 0 0 1.8-1.8v-6.4a1.8 1.8 0 0 0-1.8-1.8H16"/>',
  addList: '<path d="M4 6h11M4 11h11M4 16h7M17.5 13v7M14 16.5h7"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6M12 3.2a13.5 13.5 0 0 1 0 17.6M12 3.2a13.5 13.5 0 0 0 0 17.6"/>',
  news: '<rect x="3.5" y="4.5" width="13" height="15" rx="2"/><path d="M16.5 8.5h2.5a1.5 1.5 0 0 1 1.5 1.5v7.5a2 2 0 0 1-4 0M7 8.5h6M7 12h6M7 15.5h4"/>',
  sliders: '<path d="M4 6.5h9M17.5 6.5H20M4 12h2.5M11 12h9M4 17.5h7M15.5 17.5H20"/><circle cx="15.3" cy="6.5" r="2.2"/><circle cx="8.7" cy="12" r="2.2"/><circle cx="13.3" cy="17.5" r="2.2"/>',
  history: '<path d="M4.2 12A7.8 7.8 0 1 0 6.6 6.4L4.2 8.7"/><path d="M4.2 4.4v4.3h4.3M12 8v4.3l3 1.8"/>',
  wave: '<path d="M4 10v4M8 6.5v11M12 4v16M16 7.5v9M20 10.5v3"/>',
  bolt: '<path d="M13 3 5.5 13.5H11l-1 7.5 7.5-10.5H12z"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.5 18.3h3"/>',
  addSquare: '<rect x="4" y="4" width="16" height="16" rx="3.8"/><path d="M12 8.5v7M8.5 12h7"/>',
  video: '<rect x="2.8" y="5" width="18.4" height="14" rx="3.2"/><path d="m10 9.2 5 2.8-5 2.8z" fill="currentColor"/>',
  expand: '<path d="M14.5 4H20v5.5M20 4l-6.5 6.5M9.5 20H4v-5.5M4 20l6.5-6.5"/>',
  grip: '<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>',
  key: '<circle cx="8" cy="15" r="4.2"/><path d="m11 12 9-9M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  airplay: '<path d="M6.5 16.8H5.3A2.3 2.3 0 0 1 3 14.5V6.3A2.3 2.3 0 0 1 5.3 4h13.4A2.3 2.3 0 0 1 21 6.3v8.2a2.3 2.3 0 0 1-2.3 2.3h-1.2"/><path d="m12 13.6 5 6.4H7z" fill="currentColor"/>',
  verified: `<path d="M12 2.8l2.2 1.6 2.7-.2.9 2.6 2.3 1.5-.8 2.6.8 2.6-2.3 1.5-.9 2.6-2.7-.2L12 19.4l-2.2-1.6-2.7.2-.9-2.6-2.3-1.5.8-2.6-.8-2.6 2.3-1.5.9-2.6 2.7.2z" ${F}/><path d="m8.8 11.4 2.2 2.2 4.2-4.2" stroke="#0b0b10" stroke-width="2"/>`,
  disc: '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="2.6"/><path d="M12 3.2a8.8 8.8 0 0 1 8.8 8.8" opacity=".5"/>',
  trend: '<path d="m3.5 16.5 5.5-5.5 4 4 7.5-7.5"/><path d="M15.5 7.5h5v5"/>',
  sparkle: '<path d="M12 3.5 13.7 9a2 2 0 0 0 1.3 1.3l5.5 1.7-5.5 1.7a2 2 0 0 0-1.3 1.3L12 20.5 10.3 15A2 2 0 0 0 9 13.7L3.5 12 9 10.3A2 2 0 0 0 10.3 9z"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4.5" height="6.5" rx="1.8"/><rect x="16" y="14" width="4.5" height="6.5" rx="1.8"/>',
  sort: '<path d="M7 5v14M3.8 15.8 7 19l3.2-3.2M17 19V5M13.8 8.2 17 5l3.2 3.2"/>',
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

/** The app mark: five sound bars inside a rounded wave. */
export const MARK_SVG =
  '<defs><linearGradient id="fm-g" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5EF0C9"/><stop offset=".5" stop-color="#7C6CFF"/><stop offset="1" stop-color="#FF4FA3"/></linearGradient></defs>' +
  '<g fill="url(#fm-g)"><rect x="8" y="24" width="7" height="16" rx="3.5"/><rect x="19" y="14" width="7" height="36" rx="3.5"/><rect x="30" y="6" width="7" height="52" rx="3.5"/><rect x="41" y="17" width="7" height="30" rx="3.5"/><rect x="52" y="26" width="5" height="12" rx="2.5"/></g>';

export function logoMark(cls) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('class', 'logo-mark' + (cls ? ' ' + cls : ''));
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = MARK_SVG;
  return svg;
}
