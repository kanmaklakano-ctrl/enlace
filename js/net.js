// Network helpers.
//
// An installed web app is served over https, and browsers then refuse to call
// plain http:// servers ("mixed content"). Many IPTV providers still use
// http://, so every fetch goes through smartFetch(), which tries the https
// equivalents of the address and, if the user configured one, a relay.

export class NetError extends Error {
  /**
   * kind:
   *  - insecure: http:// address requested from an https page (blocked by the browser)
   *  - blocked:  the browser gave no detail (server unreachable, CORS refusal, offline)
   *  - timeout | http | parse | auth | aborted
   */
  constructor(kind, message, extra) {
    super(message || kind);
    this.name = 'NetError';
    this.kind = kind;
    if (extra) Object.assign(this, extra);
  }
}

export const pageIsHttps = () => location.protocol === 'https:';

export function isInsecureFromHere(url) {
  return pageIsHttps() && /^http:\/\//i.test(String(url || '').trim());
}

/** https:// alternatives worth trying for an http:// URL (same port, then default port). */
export function httpsVariants(url) {
  const out = [];
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:') return out;
    u.protocol = 'https:';
    out.push(u.href);
    if (u.port && u.port !== '443') {
      u.port = '';
      out.push(u.href);
    }
  } catch { /* not a URL */ }
  return out;
}

export function proxied(url, proxy) {
  if (!proxy) return '';
  return proxy.includes('{url}') ? proxy.replace('{url}', encodeURIComponent(url)) : proxy + encodeURIComponent(url);
}

/**
 * GET a URL as text. `timeout` is an inactivity timeout: it restarts every
 * time data arrives, so large playlists on slow connections still complete.
 */
export async function fetchText(url, { timeout = 25000, signal, onProgress } = {}) {
  let reason = null;
  const ctrl = new AbortController();
  let timer = 0;
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      reason = 'timeout';
      ctrl.abort();
    }, timeout);
  };
  const onAbort = () => {
    reason = 'aborted';
    ctrl.abort();
  };
  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  arm();
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) throw new NetError('http', 'HTTP ' + res.status, { status: res.status });
    arm();
    if (!res.body || !res.body.getReader) return await res.text();
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let out = '';
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      out += decoder.decode(value, { stream: true });
      arm();
      if (onProgress) onProgress(bytes);
    }
    out += decoder.decode();
    return out;
  } catch (e) {
    if (e instanceof NetError) throw e;
    if (reason) throw new NetError(reason);
    if (navigator.onLine === false) throw new NetError('offline');
    throw new NetError('blocked', String((e && e.message) || e));
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/**
 * Fetch text trying direct access, https variants, then the relay.
 * Resolves with { text, url, via } where via is 'direct' | 'https' | 'proxy'.
 */
export async function smartFetch(url, opts = {}) {
  const insecure = isInsecureFromHere(url);
  const attempts = [];
  if (!insecure) attempts.push({ url, via: 'direct' });
  else for (const v of httpsVariants(url)) attempts.push({ url: v, via: 'https', timeout: 8000 });
  if (opts.proxy) attempts.push({ url: proxied(url, opts.proxy), via: 'proxy' });

  let lastErr = null;
  for (const a of attempts) {
    try {
      const text = await fetchText(a.url, { ...opts, timeout: a.timeout || opts.timeout });
      if (opts.accept && !opts.accept(text)) throw new NetError('parse');
      return { text, url: a.url, via: a.via };
    } catch (e) {
      if (e.kind === 'aborted') throw e;
      lastErr = e;
    }
  }
  if (insecure && (!lastErr || lastErr.kind !== 'offline')) {
    throw new NetError('insecure', 'http blocked from https page', { cause: lastErr });
  }
  throw lastErr || new NetError('blocked');
}

export function parseJsonLoose(text) {
  let s = String(text || '');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  s = s.trim();
  try {
    return JSON.parse(s);
  } catch { /* some panels print warnings before the JSON */ }
  const i = s.search(/[[{]/);
  if (i > 0) {
    try {
      return JSON.parse(s.slice(i));
    } catch { /* not JSON at all */ }
  }
  throw new NetError('parse', 'invalid JSON');
}
