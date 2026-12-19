// Dominant colour of an artwork, used to tint page headers and the player
// (as music apps do). Works only for images served with CORS headers;
// otherwise the caller keeps its fallback colour.

const cache = new Map();

export function artColor(url) {
  if (!url) return Promise.resolve(null);
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const timer = setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 24, 24);
        const d = ctx.getImageData(0, 0, 24, 24).data;
        // Weighted average that favours saturated, mid-bright pixels.
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const R = d[i], G = d[i + 1], B = d[i + 2];
          const max = Math.max(R, G, B), min = Math.min(R, G, B);
          const sat = max ? (max - min) / max : 0;
          const lum = (max + min) / 510;
          const weight = 0.15 + sat * 1.6 + (lum > 0.12 && lum < 0.85 ? 0.5 : 0);
          r += R * weight;
          g += G * weight;
          b += B * weight;
          w += weight;
        }
        resolve(toHsl(r / w, g / w, b / w));
      } catch {
        resolve(null); // tainted canvas: no CORS on this image
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
  cache.set(url, p);
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return p;
}

function toHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  // Keep it rich but never too bright behind white text.
  return { h: Math.round(h), s: Math.round(Math.min(78, Math.max(28, s * 100))), l: Math.round(Math.min(40, Math.max(22, l * 100))) };
}

/** Apply the artwork colour to an element as --tone (an hsl() colour). */
export function tone(el, url, fallbackHue) {
  if (fallbackHue != null) el.style.setProperty('--tone', `hsl(${fallbackHue} 45% 30%)`);
  artColor(url).then((c) => {
    if (c) el.style.setProperty('--tone', `hsl(${c.h} ${c.s}% ${c.l}%)`);
  });
}
