// Video player: playback engines (native, hls.js, mpegts.js), automatic
// fallbacks and reconnection, zapping, mini player, AirPlay / picture in
// picture, resume, and hand-off to other apps when a stream cannot be
// played inside a web page.

import { h, tint, fmtTime, isIOS, isSafari, isTouch, safeUrl, copyText, setKids } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { state, bus, getSource, APP_NAME, saveProgressNow } from './state.js';
import { candidatesFor, directUrl, browserUrl, externalLink, extOf, EXTERNAL_PLAYERS } from './streams.js';
import { pushRecent, setProgress, getProgress, progressKey, clientFor, catName } from './catalog.js';
import { art, favButton, iconButton, openActions, toast, registerOverlay, dismiss, overlayDepth, topOverlay, channelRow, lazyList, spinner } from './ui.js';
import { isInsecureFromHere } from './net.js';

const P = {
  root: null,
  item: null,
  ep: null,
  list: [],
  index: -1,
  meta: null,
  attempts: [],
  ai: 0,
  token: 0,
  hls: null,
  mpegts: null,
  status: 'idle', // idle | loading | playing | buffering | paused | error | handoff
  expanded: false,
  overlay: null,
  played: false, // the current attempt reached the "playing" state
  everPlayed: false,
  retries: 0,
  netRetries: 0,
  mediaRecovered: false,
  needsTap: false,
  resumeAt: 0,
  errors: [],
  watchdog: 0,
  hideTimer: 0,
  beat: 0,
  lastTime: 0,
  lastAdvance: 0,
  lastSaved: 0,
  fill: false,
  forceLand: false,
  scrubbing: false,
  lastTap: 0,
  epgToken: 0,
  listHandle: null,
  drawerHandle: null,
  playingSince: 0,
  staleTimer: 0,
  stale: false, // a paused live stream whose connection was given back
  handoffApp: false,
};
let video = null;
const els = {};
const blockedOrigins = new Set();
/** Origins that have really played from here: never reported as "blocked by the browser". */
const playedOrigins = new Set();
const epgCache = new Map();
const libs = {};

const isLiveItem = () => !!P.item && P.item.kind === 'live';
/** True when the current stream is a real live feed (no end, nothing to seek). */
const liveStream = () => {
  if (P.hls) return P.hlsLive == null ? isLiveItem() : P.hlsLive;
  if (P.mpegts) return isLiveItem();
  return !isFinite(video.duration);
};
const seekable = () => isFinite(video.duration) && video.duration > 0 && !liveStream();
const canNativeHls = () => !!video.canPlayType('application/vnd.apple.mpegurl');
const hasMse = () => 'MediaSource' in window || 'ManagedMediaSource' in window;
const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
};

/* ------------------------------------------------------------------ build */

export function initPlayer() {
  P.root = document.getElementById('player');
  video = h('video', { class: 'p-video', playsinline: true, 'webkit-playsinline': true, 'x-webkit-airplay': 'allow', preload: 'auto' });
  try {
    video.autoPictureInPicture = true;
  } catch { /* not supported */ }

  els.poster = h('div', { class: 'p-poster' });
  els.spinText = h('div', { class: 'p-spin-text' });
  els.spin = h('div', { class: 'p-spin' }, spinner('lg'), els.spinText);
  els.title = h('div', { class: 'p-title' });
  els.sub = h('div', { class: 'p-sub' });
  els.btnAir = iconButton('airplay', 'AirPlay', onAirplay, 'glass');
  els.btnAir.hidden = true;
  els.btnPip = iconButton('pip', t('player.pip'), togglePip, 'glass');
  els.btnPip.hidden = !pipSupported();

  const top = h(
    'div',
    { class: 'p-top' },
    iconButton('chevronDown', t('player.minimize'), () => minimize(), 'glass'),
    h('div', { class: 'p-heading' }, els.title, els.sub),
    els.btnAir,
    els.btnPip,
    iconButton('more', t('a.more'), openMenu, 'glass'),
  );

  els.btnPrev = iconButton('prev', t('player.prev'), () => zap(-1), 'p-skip');
  els.btnNext = iconButton('next', t('player.next'), () => zap(1), 'p-skip');
  els.btnBack = iconButton('back10', t('player.back10'), () => seekBy(-10), 'p-skip');
  els.btnFwd = iconButton('fwd10', t('player.fwd10'), () => seekBy(10), 'p-skip');
  els.btnPlay = h('button', { class: 'p-play', type: 'button', 'aria-label': t('player.play'), onclick: togglePlay }, icon('play'));
  const center = h('div', { class: 'p-center' }, els.btnPrev, els.btnBack, els.btnPlay, els.btnFwd, els.btnNext);

  els.live = h('span', { class: 'p-live' }, h('i'), t('player.live'));
  els.cur = h('span', { class: 'p-time', text: '0:00' });
  els.dur = h('span', { class: 'p-time', text: '0:00' });
  els.seek = h('input', { type: 'range', class: 'p-seek', min: '0', max: '1000', step: '1', value: '0', 'aria-label': t('player.seek') });
  els.seek.addEventListener('input', () => {
    P.scrubbing = true;
    if (seekable()) els.cur.textContent = fmtTime((els.seek.value / 1000) * video.duration);
    paintSeek();
    showControls();
  });
  els.seek.addEventListener('change', () => {
    if (seekable()) video.currentTime = (els.seek.value / 1000) * video.duration;
    P.scrubbing = false;
    showControls();
  });
  for (const ev of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'blur']) {
    els.seek.addEventListener(ev, () => setTimeout(() => (P.scrubbing = false), 300));
  }
  els.timeline = h('div', { class: 'p-timeline' }, els.cur, els.seek, els.dur);

  els.btnMute = iconButton('volume', t('player.mute'), toggleMute, 'ghost');
  els.btnFill = iconButton('aspect', t('player.fill'), toggleFill, 'ghost');
  els.btnList = iconButton('list', t('player.channels'), () => toggleDrawer(), 'ghost p-btn-list');
  els.btnRotate = iconButton('rotate', t('player.rotate'), toggleRotate, 'ghost p-btn-rotate');
  els.btnFs = iconButton('expand', t('player.fullscreen'), toggleFullscreen, 'ghost');
  const bottom = h(
    'div',
    { class: 'p-bottom' },
    h('div', { class: 'p-bottom-row' }, els.live, els.timeline),
    h('div', { class: 'p-tools' }, els.btnMute, els.btnFill, h('span', { class: 'p-tools-gap' }), els.btnList, els.btnRotate, els.btnFs),
  );

  els.controls = h('div', { class: 'p-controls' }, top, center, bottom);
  els.error = h('div', { class: 'p-error' });
  els.tap = h('button', { class: 'p-tap', type: 'button', onclick: () => tryPlay() }, icon('play'), h('span', { text: t('player.tapToPlay') }));
  els.miniPlay = h('button', { class: 'p-mini-btn', type: 'button', 'aria-label': t('player.play'), onclick: (e) => (e.stopPropagation(), togglePlay()) }, icon('pause'));
  els.mini = h(
    'div',
    { class: 'p-mini' },
    els.miniPlay,
    h('button', { class: 'p-mini-btn', type: 'button', 'aria-label': t('player.stop'), onclick: (e) => (e.stopPropagation(), closePlayer()) }, icon('close')),
  );
  els.stage = h('div', { class: 'p-stage' }, video, els.poster, els.spin, els.tap, els.controls, els.error, els.mini);

  els.info = h('div', { class: 'p-info' });
  els.drawerList = h('div', { class: 'p-drawer-list' });
  els.drawer = h(
    'div',
    { class: 'p-drawer' },
    h('div', { class: 'p-drawer-backdrop', onclick: () => toggleDrawer(false) }),
    h('div', { class: 'p-drawer-panel' }, h('div', { class: 'p-drawer-head' }, (els.drawerTitle = h('strong')), iconButton('close', t('a.close'), () => toggleDrawer(false), 'ghost')), els.drawerList),
  );
  P.root.append(els.stage, els.info, els.drawer);

  els.stage.addEventListener('click', onStageClick);
  enableSwipeDown(els.stage);

  const on = (name, fn) => video.addEventListener(name, fn);
  on('loadedmetadata', onLoadedMeta);
  on('playing', onPlaying);
  on('pause', onPause);
  on('waiting', () => P.status === 'playing' && setStatus('buffering'));
  on('timeupdate', onTime);
  on('durationchange', updateMode);
  on('ended', onEnded);
  on('error', () => {
    if (P.status === 'idle' || P.status === 'error' || P.status === 'handoff') return;
    // Errors raised while the element is being reset are not playback failures,
    // and hls.js reports its own (after trying to recover the decoder).
    if (!video.error || !video.currentSrc || P.hls) return;
    onEngineError('media:' + video.error.code);
  });
  on('resize', syncAudioOnly);
  on('volumechange', () => setKids(els.btnMute, icon(video.muted ? 'mute' : 'volume')));
  on('webkitplaybacktargetavailabilitychanged', (e) => {
    els.btnAir.hidden = e.availability !== 'available';
  });

  window.addEventListener('resize', updateLayout);
  window.addEventListener('orientationchange', () => setTimeout(updateLayout, 150));
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistProgress(true);
    else P.lastAdvance = Date.now();
  });
  // Leaving the system full-screen player (iPhone) often pauses the video: show the controls.
  on('webkitendfullscreen', () => P.item && showControls(true));
  window.addEventListener('pagehide', () => persistProgress(true));
  P.beat = setInterval(heartbeat, 2000);
}

/* --------------------------------------------------------------- open/close */

/**
 * Start playback. Must be called from a user gesture (tap), which is what
 * allows playback with sound on iOS.
 * opts: { list, ep, eps, meta }
 */
export function openPlayer(item, opts = {}) {
  if (!item) return;
  persistProgress(true);
  const sameItem = !!P.item && P.item.key === item.key;
  P.item = item;
  P.ep = opts.ep || null;
  P.meta = opts.meta || (P.ep && sameItem ? P.meta : null);
  if (P.ep) {
    P.list = opts.eps && opts.eps.length ? opts.eps : [P.ep];
    P.index = P.list.indexOf(P.ep);
    if (P.index === -1) P.index = P.list.findIndex((e) => e.id === P.ep.id);
  } else {
    P.list = opts.list && opts.list.length ? opts.list : [item];
    // By identity first: a playlist may list the same address twice.
    P.index = P.list.indexOf(item);
    if (P.index === -1) P.index = P.list.findIndex((x) => x.key === item.key);
    if (P.index === -1) {
      P.list = [item];
      P.index = 0;
    }
  }
  P.retries = 0;
  P.errors = [];
  P.everPlayed = false;
  P.resumeAt = 0;
  P.recentDone = false;
  P.attempts = buildAttempts(candidatesFor(item, P.ep));

  P.root.hidden = false;
  document.body.classList.add('has-player');
  renderMeta();
  toggleDrawer(false);
  if (!P.expanded && opts.expand !== false) expand();
  updateMode();

  if (!P.attempts.length || navigator.onLine === false) return fail();
  if (P.attempts.every((a) => !a.relay && isInsecureFromHere(a.url) && blockedOrigins.has(originOf(a.url)))) return fail();

  // Bless the element inside the gesture so that engines which start
  // asynchronously (hls.js, mpegts.js) may still begin playback with sound.
  if (P.attempts[0].engine !== 'native') {
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
  }
  startAttempt(0);
  loadEpg();
}

function buildAttempts(cands) {
  const preferNative = isSafari && canNativeHls();
  const out = [];
  for (const c of cands) {
    let engines;
    switch (c.type) {
      case 'hls':
        // Safari plays HLS itself (AirPlay, no cross-origin limits); hls.js is the
        // second chance for streams it rejects. Elsewhere it is the other way round.
        engines = preferNative ? ['native', hasMse() ? 'hlsjs' : null] : hasMse() ? ['hlsjs', canNativeHls() ? 'native' : null] : ['native'];
        break;
      case 'ts':
        engines = hasMse() ? ['mpegts'] : [];
        break;
      case 'file':
        engines = ['native'];
        break;
      case 'unknown':
        engines = preferNative ? ['native', hasMse() ? 'hlsjs' : null, hasMse() ? 'mpegts' : null] : hasMse() ? ['hlsjs', 'mpegts', 'native'] : ['native'];
        break;
      default:
        engines = [];
    }
    for (const engine of engines) if (engine) out.push({ ...c, engine });
  }
  return out;
}

function expand() {
  if (P.expanded) return;
  P.expanded = true;
  P.root.classList.remove('is-min');
  P.root.classList.add('is-open');
  P.root.style.zIndex = String(100 + overlayDepth() * 2 + 2);
  const o = {
    _close() {
      P.expanded = false;
      P.overlay = null;
      exitForcedLandscape();
      toggleDrawer(false);
      if (P.item && P.status !== 'error' && P.status !== 'handoff') {
        P.root.classList.remove('is-open');
        P.root.classList.add('is-min');
        P.root.style.zIndex = '';
        document.body.classList.add('has-mini');
      } else {
        stopAndHide();
      }
    },
  };
  P.overlay = registerOverlay(o);
  document.body.classList.remove('has-mini');
  updateLayout();
  showControls();
}

export function minimize() {
  if (P.overlay) return dismiss(P.overlay);
  return Promise.resolve();
}

export function closePlayer() {
  persistProgress(true);
  const o = P.overlay;
  teardown();
  P.item = null;
  if (o) return dismiss(o);
  stopAndHide();
  return Promise.resolve();
}

function stopAndHide() {
  teardown();
  P.item = null;
  P.ep = null;
  P.status = 'idle';
  P.root.hidden = true;
  P.root.classList.remove('is-open', 'is-min');
  P.root.style.zIndex = '';
  document.body.classList.remove('has-mini', 'has-player');
  P.root.classList.remove('is-stale', 'audio-only', 'needs-tap');
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = null;
      for (const a of ['play', 'pause', 'previoustrack', 'nexttrack', 'seekbackward', 'seekforward']) navigator.mediaSession.setActionHandler(a, null);
    } catch { /* ignore */ }
  }
}

export const playerActive = () => !!P.item;

/**
 * Call from inside a tap when playback will only start after an animation or
 * a network round trip: it marks the video element as user-activated, which
 * iOS requires before it lets a page play sound.
 */
export function primePlayback() {
  if (!video || P.item) return;
  try {
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
  } catch { /* ignore */ }
}

/* ---------------------------------------------------------------- engines */

function loadLib(src, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (!libs[src]) {
    libs[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => (window[globalName] ? resolve(window[globalName]) : reject(new Error('missing ' + globalName)));
      s.onerror = () => {
        delete libs[src];
        s.remove();
        reject(new Error('load ' + src));
      };
      document.head.appendChild(s);
    });
  }
  return libs[src];
}

function teardown() {
  P.token++;
  clearTimeout(P.watchdog);
  clearTimeout(P.staleTimer);
  if (P.hls) {
    try {
      P.hls.destroy();
    } catch { /* already gone */ }
    P.hls = null;
  }
  if (P.mpegts) {
    try {
      P.mpegts.pause();
      P.mpegts.unload();
      P.mpegts.detachMediaElement();
      P.mpegts.destroy();
    } catch { /* already gone */ }
    P.mpegts = null;
  }
  // The MSE engines hand the element a media-source object and switch AirPlay
  // off on iOS; undo both so the next (possibly native) attempt starts clean.
  try {
    if (video.srcObject) video.srcObject = null;
    video.disableRemotePlayback = false;
  } catch { /* not supported */ }
  // Release the connection: providers often allow a single stream at a time.
  if (video.getAttribute('src') || video.currentSrc) {
    try {
      video.pause();
    } catch { /* ignore */ }
    video.removeAttribute('src');
    try {
      video.load();
    } catch { /* ignore */ }
  }
}

function startAttempt(i) {
  teardown();
  const a = P.attempts[i];
  if (!a) return fail();
  P.ai = i;
  P.played = false;
  P.progressed = false;
  P.startedAt = Date.now();
  P.startTime = -1;
  P.hlsLive = null;
  P.pausedAt = 0;
  P.netRetries = 0;
  P.mediaRecovered = false;
  P.needsTap = false;
  P.stale = false;
  P.root.classList.remove('is-stale');
  P.lastAdvance = Date.now();
  const token = P.token;
  setStatus('loading');

  const suspect = isInsecureFromHere(a.url) && !playedOrigins.has(originOf(a.url));
  const wait = a.relay ? 30000 : suspect ? 10000 : 20000;
  P.watchdog = setTimeout(() => {
    if (token !== P.token || P.played) return;
    if (P.needsTap) return;
    if (video.readyState >= 2) {
      // Data arrived but playback did not start by itself: ask for a tap.
      P.needsTap = true;
      P.root.classList.add('needs-tap');
      setStatus('paused');
      return;
    }
    nextAttempt('timeout');
  }, wait);

  if (a.engine === 'native') {
    const src = safeUrl(a.url);
    if (!src) return nextAttempt('url');
    video.src = src;
    tryPlay();
  } else if (a.engine === 'hlsjs') {
    loadLib('vendor/hls.min.js', 'Hls')
      .then((Hls) => {
        if (token !== P.token) return;
        if (!Hls.isSupported()) return nextAttempt('unsupported');
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          backBufferLength: 30,
          maxBufferLength: 20,
          manifestLoadingMaxRetry: 1,
          levelLoadingMaxRetry: 3,
          fragLoadingMaxRetry: 4,
          startPosition: P.resumeAt > 0 ? P.resumeAt : -1,
        });
        P.hls = hls;
        hls.on(Hls.Events.MANIFEST_PARSED, () => token === P.token && tryPlay());
        hls.on(Hls.Events.LEVEL_LOADED, (_e, data) => {
          if (token !== P.token) return;
          P.hlsLive = !!(data && data.details && data.details.live);
          updateMode();
        });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (token !== P.token || !data || !data.fatal) return;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !P.mediaRecovered) {
            P.mediaRecovered = true;
            hls.recoverMediaError();
            return;
          }
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && P.played && P.netRetries < 3) {
            P.netRetries++;
            setStatus('buffering');
            setTimeout(() => token === P.token && P.hls === hls && hls.startLoad(), 1500);
            return;
          }
          onEngineError('hls:' + data.details);
        });
        hls.attachMedia(video);
        hls.loadSource(a.url);
      })
      .catch(() => token === P.token && nextAttempt('lib'));
  } else if (a.engine === 'mpegts') {
    loadLib('vendor/mpegts.js', 'mpegts')
      .then((mpegts) => {
        if (token !== P.token) return;
        const features = mpegts.getFeatureList();
        if (!features.mseLivePlayback) return nextAttempt('unsupported');
        const p = mpegts.createPlayer(
          { type: 'mpegts', isLive: isLiveItem(), url: a.url },
          { enableWorker: true, enableStashBuffer: false, liveBufferLatencyChasing: false, autoCleanupSourceBuffer: true, lazyLoad: false },
        );
        P.mpegts = p;
        p.on(mpegts.Events.ERROR, (type, detail) => token === P.token && onEngineError('ts:' + type + ':' + detail));
        p.attachMediaElement(video);
        p.load();
        tryPlay();
      })
      .catch(() => token === P.token && nextAttempt('lib'));
  }
}

function tryPlay() {
  P.needsTap = false;
  P.root.classList.remove('needs-tap');
  let p;
  try {
    p = P.mpegts ? P.mpegts.play() : video.play();
  } catch {
    return;
  }
  if (p && p.catch) {
    const token = P.token;
    p.catch((e) => {
      if (token !== P.token || !e || e.name !== 'NotAllowedError') return;
      // The browser wants an explicit tap before playing with sound.
      P.needsTap = true;
      P.root.classList.add('needs-tap');
      setStatus('paused');
    });
  }
}

function onEngineError(detail) {
  if (P.status === 'idle' || P.status === 'error' || P.status === 'handoff') return;
  // Paused: do not start the sound again unprompted. Reconnect on the next "play".
  if (P.status === 'paused' && P.played && !P.needsTap) return goStale();
  if (P.played) recover(detail);
  else nextAttempt(detail);
}

/** Drop the connection of a paused live stream; pressing play reconnects. */
function goStale() {
  teardown();
  P.stale = true;
  P.root.classList.add('is-stale');
}

/** Audio-only streams keep the artwork on screen. Needs solid evidence: a picture may arrive late. */
function syncAudioOnly() {
  if (!P.item) return;
  const noPicture = video.videoWidth === 0 && (!video.videoTracks || video.videoTracks.length === 0);
  const settled = P.played && Date.now() - P.playingSince > 3500;
  P.root.classList.toggle('audio-only', noPicture && settled && (P.status === 'playing' || P.status === 'buffering' || P.status === 'paused'));
}

function nextAttempt(reason) {
  P.errors.push(reason);
  let i = P.ai + 1;
  // A server that never answered will not answer another engine either.
  if (reason === 'timeout') while (i < P.attempts.length && P.attempts[i].url === P.attempts[P.ai].url) i++;
  if (i < P.attempts.length) startAttempt(i);
  else fail();
}

/** A stream that was playing broke: reconnect to it before giving up. */
function recover(reason) {
  // It announced playback but never advanced: move on instead of reconnecting.
  if (!P.progressed || P.retries >= 3) return nextAttempt(reason);
  P.retries++;
  if (!isLiveItem() && seekable()) P.resumeAt = video.currentTime;
  els.spinText.textContent = t('player.reconnecting');
  startAttempt(P.ai);
}

function heartbeat() {
  if (!P.item || P.status === 'idle' || P.status === 'error' || P.status === 'handoff') return;
  // Timers are suspended in the background: never count that time as a stall.
  if (document.visibilityState === 'hidden' || video.paused || P.needsTap || P.stale || P.status === 'loading' || video.seeking) {
    P.lastTime = video.currentTime;
    P.lastAdvance = Date.now();
    return;
  }
  syncAudioOnly();
  if (video.currentTime !== P.lastTime) {
    if (P.startTime < 0) P.startTime = video.currentTime;
    else if (Math.abs(video.currentTime - P.startTime) > 1) P.progressed = true;
    // A long stable run earns back the reconnection budget.
    if (P.progressed && Date.now() - P.startedAt > 90000) P.retries = 0;
    P.lastTime = video.currentTime;
    P.lastAdvance = Date.now();
    if (P.status === 'buffering') setStatus('playing');
    return;
  }
  const idle = Date.now() - P.lastAdvance;
  if (idle > 2500 && P.status === 'playing') setStatus('buffering');
  if (idle > (!P.progressed ? 12000 : isLiveItem() ? 14000 : 30000)) {
    P.lastAdvance = Date.now();
    recover('stall');
  }
}

/* ----------------------------------------------------------- video events */

function onLoadedMeta() {
  if (!P.item) return;
  updateMode();
  if (P.resumeAt > 0 && seekable()) {
    try {
      video.currentTime = Math.min(P.resumeAt, video.duration - 2);
    } catch { /* ignore */ }
    P.resumeAt = 0;
    return;
  }
  if (isLiveItem() || !state.settings.resume || !seekable() || P.everPlayed) return;
  const saved = getProgress(progressKey(P.item, P.ep));
  if (saved && saved.pos > 20 && saved.pos < video.duration - 20) {
    try {
      video.currentTime = saved.pos;
    } catch { /* ignore */ }
    toast(t('player.resumed', { time: fmtTime(saved.pos) }), {
      icon: 'history',
      duration: 5000,
      action: { label: t('player.restart'), fn: () => (video.currentTime = 0) },
    });
  }
}

function onPlaying() {
  if (!P.item) return;
  clearTimeout(P.watchdog);
  clearTimeout(P.staleTimer);
  if (!P.played) P.playingSince = Date.now();
  P.played = true;
  P.everPlayed = true;
  P.needsTap = false;
  P.root.classList.remove('needs-tap');
  P.lastAdvance = Date.now();
  // This server does play from here: its other channels must never be called "blocked".
  const a = P.attempts[P.ai];
  if (a && !a.relay) {
    playedOrigins.add(originOf(a.url));
    blockedOrigins.delete(originOf(a.url));
  }
  setStatus('playing');
  syncAudioOnly();
  if (!P.recentDone) {
    P.recentDone = true;
    pushRecent(P.item, P.ep);
  }
  updateMediaSession();
  scheduleHide();
}

function onPause() {
  if (P.status === 'playing' || P.status === 'buffering') {
    if (video.ended) return;
    P.pausedAt = Date.now();
    setStatus('paused');
    persistProgress(true);
    // Providers often allow one connection: do not hold it while paused.
    clearTimeout(P.staleTimer);
    if (isLiveItem() && !seekable()) {
      P.staleTimer = setTimeout(() => P.item && P.status === 'paused' && !P.needsTap && goStale(), 20000);
    }
  }
}

function onTime() {
  if (!P.item) return;
  if (seekable() && !P.scrubbing) {
    els.seek.value = String(Math.round((video.currentTime / video.duration) * 1000));
    els.cur.textContent = fmtTime(video.currentTime);
    els.dur.textContent = '-' + fmtTime(video.duration - video.currentTime);
    paintSeek();
  }
  if (Date.now() - P.lastSaved > 5000) persistProgress(false);
}

function paintSeek() {
  els.seek.style.setProperty('--p', (els.seek.value / 10).toFixed(1) + '%');
}

function persistProgress(flush) {
  if (!P.item || state.resetting || isLiveItem() || !video || !seekable() || !P.everPlayed) return;
  P.lastSaved = Date.now();
  setProgress(progressKey(P.item, P.ep), video.currentTime, video.duration);
  if (flush) {
    saveProgressNow();
    bus.emit('progress');
  }
}

function onEnded() {
  if (!P.item) return;
  if (isLiveItem() && !seekable()) return recover('ended');
  persistProgress(true);
  if (P.ep && state.settings.autoNext && P.index >= 0 && P.index < P.list.length - 1) {
    openPlayer(P.item, { ep: P.list[P.index + 1], eps: P.list, expand: false });
    return;
  }
  setStatus('paused');
  showControls();
}

/* ------------------------------------------------------------------ status */

function setStatus(s) {
  P.status = s;
  P.root.dataset.status = s;
  const playing = s === 'playing' || s === 'buffering' || s === 'loading';
  setKids(els.btnPlay, icon(playing ? 'pause' : 'play'));
  els.btnPlay.setAttribute('aria-label', t(playing ? 'player.pause' : 'player.play'));
  setKids(els.miniPlay, icon(playing ? 'pause' : 'play'));
  if (s === 'loading') {
    P.root.classList.remove('audio-only');
    if (!P.retries) els.spinText.textContent = '';
  }
  if (s !== 'playing') showControls(true);
}

/** Switch the controls between "live" and "seekable" layouts. */
function updateMode() {
  if (!P.item) return;
  const canSeek = seekable();
  P.root.classList.toggle('can-seek', canSeek);
  P.root.classList.toggle('is-live', isLiveItem() && !canSeek);
  const many = P.list.length > 1;
  // Channels: previous/next always available (wraps). Episodes: bounded.
  els.btnPrev.hidden = !many;
  els.btnNext.hidden = !many;
  els.btnPrev.disabled = !!P.ep && P.index <= 0;
  els.btnNext.disabled = !!P.ep && P.index >= P.list.length - 1;
  els.btnBack.hidden = !canSeek;
  els.btnFwd.hidden = !canSeek;
  els.btnList.hidden = !many;
}

function fail() {
  teardown();
  const urls = P.attempts.map((a) => a.url);
  const cands = candidatesFor(P.item, P.ep);
  const direct = directUrl(P.item, P.ep);
  let cause = 'generic';
  if (!cands.length || !direct) cause = 'missing';
  else if (!P.attempts.length) cause = 'unsupported';
  else if (navigator.onLine === false) cause = 'offline';
  else if (!isLiveItem() && /^(mkv|avi|wmv|flv|divx|mpg|mpeg|3gp)$/.test(extOf(direct))) cause = 'format';
  else if (urls.every((u) => isInsecureFromHere(u)) && !urls.some((u) => playedOrigins.has(originOf(u)))) cause = 'insecure';
  if (cause === 'insecure') urls.forEach((u) => blockedOrigins.add(originOf(u)));
  showError(cause, direct);
}

function showError(cause, direct) {
  setStatus(cause === 'handoff' ? 'handoff' : 'error');
  const ext = extOf(direct).toUpperCase();
  const ext1 = EXTERNAL_PLAYERS.find((p) => p.id === state.settings.extPlayer) || EXTERNAL_PLAYERS[0];
  const titles = {
    insecure: t('err.insecure.title'),
    format: t('err.format.title', { ext: ext || '?' }),
    unsupported: t('err.unsupported.title'),
    offline: t('err.offline.title'),
    missing: t('err.missing.title'),
    handoff: t('err.handoff.title', { name: ext1.name }),
    generic: t('err.generic.title'),
  };
  const texts = {
    insecure: t(isIOS ? 'err.insecure.ios' : 'err.insecure.text'),
    format: t('err.format.text', { name: ext1.name }),
    unsupported: t('err.unsupported.text', { name: ext1.name }),
    offline: t('err.offline.text'),
    missing: t('err.missing.text'),
    handoff: t(P.handoffApp ? 'err.handoff.app' : 'err.handoff.text', { name: ext1.name }),
    generic: t(isLiveItem() ? 'err.generic.live' : 'err.generic.text'),
  };
  const btn = (label, ic, fn, cls = 'soft') => h('button', { class: 'btn sm ' + cls, type: 'button', onclick: fn }, ic ? icon(ic) : null, label);
  const retry = () => {
    blockedOrigins.clear();
    openPlayer(P.item, { ep: P.ep, eps: P.ep ? P.list : undefined, list: P.ep ? undefined : P.list, meta: P.meta, expand: false });
  };
  const external = () => handOff(ext1.id);
  const browser = () => openInBrowser();
  const many = P.list.length > 1 && !P.ep;
  const http = /^https?:\/\//i.test(direct);
  const inBrowser = !!browserUrl(P.item, P.ep);
  let buttons;
  switch (cause) {
    case 'insecure':
      buttons = [
        inBrowser ? btn(t(isIOS ? 'err.btn.iosPlayer' : 'err.btn.browser'), 'external', browser, 'primary') : null,
        btn(ext1.name, 'play', external, inBrowser ? 'soft' : 'primary'),
        btn(t('a.retry'), 'refresh', retry),
      ];
      break;
    case 'format':
    case 'unsupported':
      buttons = [btn(t('err.btn.openIn', { name: ext1.name }), 'play', external, 'primary'), http ? btn(t('a.copyLink'), 'copy', copyLink) : null];
      break;
    case 'offline':
      buttons = [btn(t('a.retry'), 'refresh', retry, 'primary')];
      break;
    case 'missing':
      buttons = [btn(t('a.close'), 'close', () => closePlayer(), 'primary')];
      break;
    case 'handoff':
      buttons = [btn(t('err.btn.resumeHere'), 'play', retry, 'primary'), btn(t('a.close'), 'close', () => closePlayer())];
      break;
    default:
      buttons = [btn(t('a.retry'), 'refresh', retry, 'primary'), many ? btn(t('player.next'), 'next', () => zap(1)) : null, btn(ext1.name, 'external', external)];
  }
  setKids(els.error, 
    h('div', { class: 'p-error-icon' }, icon(cause === 'handoff' ? 'external' : cause === 'offline' ? 'wifiOff' : 'alert')),
    h('h3', { text: titles[cause] }),
    h('p', { text: texts[cause] }),
    h('div', { class: 'p-error-actions' }, buttons),
    cause === 'insecure' || cause === 'format' || cause === 'unsupported' || (cause === 'handoff' && P.handoffApp)
      ? h('a', { class: 'p-error-link', href: ext1.store || EXTERNAL_PLAYERS[0].store, target: '_blank', rel: 'noopener', text: t('err.getPlayer', { name: ext1.store ? ext1.name : 'VLC' }) })
      : null,
  );
}

/* ---------------------------------------------------------------- controls */

function togglePlay() {
  if (!P.item) return;
  if (P.status === 'error' || P.status === 'handoff') return;
  if (P.stale) return startAttempt(P.ai);
  if (video.paused || P.needsTap) {
    // After a long pause a live stream is stale: reconnect instead of resuming old data.
    if (isLiveItem() && !seekable() && P.status === 'paused' && !P.needsTap && P.pausedAt && Date.now() - P.pausedAt > 20000) return startAttempt(P.ai);
    tryPlay();
  } else if (P.mpegts) P.mpegts.pause();
  else video.pause();
  showControls();
}

function seekBy(delta) {
  if (!seekable()) return;
  video.currentTime = Math.max(0, Math.min(video.duration - 1, video.currentTime + delta));
  showControls();
}

function zap(delta) {
  if (!P.item || P.list.length < 2) return;
  if (P.ep) {
    const i = P.index + delta;
    if (i < 0 || i >= P.list.length) return;
    openPlayer(P.item, { ep: P.list[i], eps: P.list, expand: false });
  } else {
    const i = (P.index + delta + P.list.length) % P.list.length;
    openPlayer(P.list[i], { list: P.list, expand: false });
  }
  showControls();
}

function toggleMute() {
  video.muted = !video.muted;
  showControls();
}

function toggleFill() {
  P.fill = !P.fill;
  P.root.classList.toggle('fill', P.fill);
  toast(t(P.fill ? 'player.fill.on' : 'player.fill.off'), { icon: 'aspect', duration: 1400 });
  showControls();
}

function toggleRotate() {
  P.forceLand = !P.forceLand;
  P.root.classList.toggle('forced-land', P.forceLand);
  updateLayout();
  showControls();
}

function exitForcedLandscape() {
  if (!P.forceLand) return;
  P.forceLand = false;
  P.root.classList.remove('forced-land');
  updateLayout();
}

function toggleFullscreen() {
  const root = P.root;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const enabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (fsEl) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else if (request && enabled) {
    try {
      const r = request.call(root);
      if (r && r.catch) r.catch(() => {});
    } catch { /* refused */ }
  } else if (video.webkitEnterFullscreen) {
    // iPhone: only the system video player can go full screen.
    try {
      video.webkitEnterFullscreen();
    } catch { /* not ready yet */ }
  }
}

function pipSupported() {
  return (
    (document.pictureInPictureEnabled && !video.disablePictureInPicture) ||
    (typeof video.webkitSupportsPresentationMode === 'function' && video.webkitSupportsPresentationMode('picture-in-picture'))
  );
}

function togglePip() {
  try {
    if (typeof video.webkitSetPresentationMode === 'function') {
      video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
    } else if (document.pictureInPictureElement) {
      document.exitPictureInPicture();
    } else {
      const r = video.requestPictureInPicture();
      if (r && r.catch) r.catch(() => {});
    }
  } catch { /* refused */ }
}

function onAirplay() {
  try {
    video.webkitShowPlaybackTargetPicker();
  } catch { /* not available */ }
}

function showControls(sticky) {
  P.root.classList.add('show-ui');
  clearTimeout(P.hideTimer);
  if (!sticky) scheduleHide();
}

function scheduleHide() {
  clearTimeout(P.hideTimer);
  P.hideTimer = setTimeout(() => {
    if (P.status === 'playing' && !P.scrubbing && !P.root.classList.contains('drawer-open')) P.root.classList.remove('show-ui');
  }, 3600);
}

function onStageClick(e) {
  if (!P.item) return;
  if (!P.expanded) {
    expand();
    return;
  }
  if (e.target.closest('button, input, a, .p-error')) return;
  const now = Date.now();
  const rect = els.stage.getBoundingClientRect();
  // Position along the stage's own horizontal axis (it may be rotated).
  const ratio = P.forceLand ? (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width;
  if (now - P.lastTap < 300 && seekable() && (ratio < 0.36 || ratio > 0.64)) {
    seekBy(ratio < 0.5 ? -10 : 10);
    P.lastTap = 0;
    return;
  }
  P.lastTap = now;
  if (P.root.classList.contains('show-ui') && P.status === 'playing') P.root.classList.remove('show-ui');
  else showControls();
}

function enableSwipeDown(el) {
  let sx = 0;
  let sy = 0;
  let active = false;
  el.addEventListener(
    'touchstart',
    (e) => {
      active = e.touches.length === 1 && P.expanded && !P.forceLand && !e.target.closest('input');
      if (!active) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true },
  );
  el.addEventListener(
    'touchend',
    (e) => {
      if (!active) return;
      active = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (dy > 80 && Math.abs(dy) > Math.abs(dx) * 1.6) minimize();
    },
    { passive: true },
  );
}

function onKey(e) {
  // Keyboard shortcuts only while the player is the top-most layer.
  if (!P.item || !P.expanded || topOverlay() !== P.overlay) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  switch (e.key) {
    case ' ':
    case 'k':
      e.preventDefault();
      togglePlay();
      break;
    case 'ArrowLeft':
      seekBy(-10);
      break;
    case 'ArrowRight':
      seekBy(10);
      break;
    case 'ArrowUp':
      zap(-1);
      break;
    case 'ArrowDown':
      zap(1);
      break;
    case 'f':
      toggleFullscreen();
      break;
    case 'm':
      toggleMute();
      break;
    default:
  }
}

function updateLayout() {
  if (!P.root) return;
  const w = window.innerWidth;
  const hgt = window.innerHeight;
  let mode = 'port';
  if (P.forceLand) mode = 'land';
  else if (w > hgt && hgt < 560) mode = 'land';
  else if (w >= 900 && w > hgt) mode = 'wide';
  P.root.dataset.mode = mode;
  els.btnRotate.hidden = !(isTouch && (mode === 'port' || P.forceLand));
  if (mode !== 'land') toggleDrawer(false);
}

/* -------------------------------------------------------------- hand-offs */

function handOff(playerId) {
  const url = directUrl(P.item, P.ep);
  if (!url) return;
  persistProgress(true);
  teardown();
  P.handoffApp = true;
  showError('handoff', url);
  const link = externalLink(playerId, url);
  // Custom schemes are opened by the system; nothing happens if the app is missing.
  if (link) window.location.href = link;
}

function openInBrowser() {
  const url = browserUrl(P.item, P.ep);
  if (!url) return;
  persistProgress(true);
  teardown();
  P.handoffApp = false;
  showError('handoff', url);
  window.open(url, '_blank', 'noopener');
}

async function copyLink() {
  const url = directUrl(P.item, P.ep);
  toast(t((await copyText(url)) ? 'toast.copied' : 'toast.copyFailed'), { icon: 'copy' });
}

function trackChoices() {
  const audio = [];
  const text = [];
  if (P.hls) {
    const hls = P.hls;
    (hls.audioTracks || []).forEach((tr, i) =>
      audio.push({ label: tr.name || tr.lang || 'Audio ' + (i + 1), active: i === hls.audioTrack, select: () => (hls.audioTrack = i) }),
    );
    const subs = hls.subtitleTracks || [];
    if (subs.length) {
      text.push({ label: t('player.subs.off'), active: hls.subtitleTrack === -1, select: () => (hls.subtitleTrack = -1) });
      subs.forEach((tr, i) =>
        text.push({
          label: tr.name || tr.lang || 'Sub ' + (i + 1),
          active: i === hls.subtitleTrack,
          select: () => {
            hls.subtitleDisplay = true;
            hls.subtitleTrack = i;
          },
        }),
      );
    }
    return { audio, text };
  }
  const at = video.audioTracks;
  if (at && at.length > 1) {
    for (let i = 0; i < at.length; i++) {
      audio.push({
        label: at[i].label || at[i].language || 'Audio ' + (i + 1),
        active: at[i].enabled,
        select: () => {
          for (let j = 0; j < at.length; j++) at[j].enabled = j === i;
        },
      });
    }
  }
  const tt = Array.from(video.textTracks || []).filter((x) => x.kind === 'subtitles' || x.kind === 'captions');
  if (tt.length) {
    text.push({ label: t('player.subs.off'), active: tt.every((x) => x.mode !== 'showing'), select: () => tt.forEach((x) => (x.mode = 'disabled')) });
    tt.forEach((tr, i) =>
      text.push({
        label: tr.label || tr.language || 'Sub ' + (i + 1),
        active: tr.mode === 'showing',
        select: () => tt.forEach((x) => (x.mode = x === tr ? 'showing' : 'disabled')),
      }),
    );
  }
  return { audio, text };
}

function openMenu() {
  if (!P.item) return;
  const url = directUrl(P.item, P.ep);
  const http = /^https?:\/\//i.test(url);
  const ext1 = EXTERNAL_PLAYERS.find((p) => p.id === state.settings.extPlayer) || EXTERNAL_PLAYERS[0];
  const tracks = P.status === 'playing' || P.status === 'paused' || P.status === 'buffering' ? trackChoices() : { audio: [], text: [] };
  const pick = (title, list) => () =>
    openActions({ title, actions: list.map((c) => ({ label: c.label, checked: c.active, onSelect: c.select })) });
  const speeds = [0.75, 1, 1.25, 1.5, 2];
  openActions({
    title: P.ep ? episodeTitle(P.ep) : P.item.name,
    actions: [
      tracks.audio.length > 1 ? { label: t('player.audio'), icon: 'volume', onSelect: pick(t('player.audio'), tracks.audio) } : null,
      tracks.text.length ? { label: t('player.subs'), icon: 'captions', onSelect: pick(t('player.subs'), tracks.text) } : null,
      seekable() && !P.mpegts
        ? {
            label: t('player.speed'),
            icon: 'bolt',
            hint: video.playbackRate + '×',
            onSelect: () =>
              openActions({
                title: t('player.speed'),
                actions: speeds.map((s) => ({ label: s + '×', checked: video.playbackRate === s, onSelect: () => (video.playbackRate = s) })),
              }),
          }
        : null,
      url ? { label: t('err.btn.openIn', { name: ext1.name }), icon: 'external', now: true, onSelect: () => handOff(ext1.id) } : null,
      browserUrl(P.item, P.ep) ? { label: t(isIOS ? 'err.btn.iosPlayer' : 'err.btn.browser'), icon: 'share', now: true, onSelect: openInBrowser } : null,
      url ? { label: t('a.copyLink'), icon: 'copy', now: true, onSelect: copyLink } : null,
      { label: t('player.stop'), icon: 'close', danger: true, onSelect: () => closePlayer() },
    ],
  });
}

/* ------------------------------------------------------------ info panels */

export function episodeTitle(ep) {
  const code = 'S' + String(ep.s || 1).padStart(2, '0') + ' E' + String(ep.e || 1).padStart(2, '0');
  return code;
}

function cleanEpisodeName(ep, serieName) {
  let n = String(ep.name || '');
  if (serieName && n.toLowerCase().startsWith(serieName.toLowerCase())) n = n.slice(serieName.length);
  n = n.replace(/^[\s\-–|:.]*S\d{1,3}[\s._-]*E\d{1,4}[\s\-–|:.]*/i, '').trim();
  return n;
}
export { cleanEpisodeName };

function renderMeta() {
  const it = P.item;
  const ep = P.ep;
  const title = it.name;
  const sub = ep ? episodeTitle(ep) + (cleanEpisodeName(ep, it.name) ? ' · ' + cleanEpisodeName(ep, it.name) : '') : catName(it);
  els.title.textContent = title;
  els.sub.textContent = sub;
  setKids(els.poster, art(it, { poster: it.kind !== 'live', cls: 'p-poster-art' }), h('div', { class: 'p-poster-name', text: title }));
  const colours = tint(title);
  for (const k in colours) P.root.style.setProperty(k, colours[k]);

  const head = h(
    'div',
    { class: 'p-meta' },
    art(it, { poster: it.kind !== 'live', cls: it.kind === 'live' ? 'md' : 'p-meta-poster' }),
    h('div', { class: 'p-meta-main' }, h('h2', { text: title }), h('div', { class: 'p-meta-sub', text: sub })),
    favButton(it, 'soft'),
    iconButton('more', t('a.more'), openMenu, 'soft'),
  );
  els.epg = h('div', { class: 'p-epg' });
  const parts = [head, els.epg];

  if (P.meta && (P.meta.plot || P.meta.genre)) {
    parts.push(
      h(
        'div',
        { class: 'p-plot' },
        P.meta.genre || P.meta.year ? h('div', { class: 'p-plot-tags', text: [P.meta.year, P.meta.genre].filter(Boolean).join(' · ') }) : null,
        P.meta.plot ? h('p', { text: P.meta.plot }) : null,
      ),
    );
  }

  if (P.listHandle) P.listHandle.destroy();
  P.listHandle = null;
  if (P.list.length > 1) {
    const listEl = h('div', { class: 'p-list' });
    parts.push(h('h3', { class: 'p-list-title', text: ep ? t('series.episodes') : t('player.channels') }), listEl);
    P.listHandle = renderZapList(listEl);
  }
  setKids(els.info, ...parts);
  els.info.scrollTop = 0;
  els.drawerTitle.textContent = ep ? t('series.episodes') : t('player.channels');
  if (P.root.classList.contains('drawer-open')) fillDrawer();
}

function renderZapList(container) {
  if (P.ep) {
    return lazyList(
      container,
      P.list,
      (ep) => {
        const active = ep.id === P.ep.id;
        const name = cleanEpisodeName(ep, P.item.name);
        return h(
          'button',
          { class: 'erow' + (active ? ' active' : ''), type: 'button', onclick: () => !active && openPlayer(P.item, { ep, eps: P.list, expand: false }) },
          h('span', { class: 'erow-num', text: String(ep.e || '') }),
          h('span', { class: 'erow-main' }, h('span', { class: 'erow-name', text: name || t('series.episodeN', { n: ep.e }) }), active ? h('span', { class: 'erow-now', text: t('player.nowPlaying') }) : null),
          active ? icon('signal') : icon('play'),
        );
      },
      { batch: 60 },
    );
  }
  // Start the list at the current channel so the next ones are one tap away.
  const n = P.list.length;
  const start = Math.max(0, P.index);
  const upcoming = Array.from({ length: Math.min(n, 400) }, (_, i) => P.list[(start + i) % n]);
  return lazyList(
    container,
    upcoming,
    (ch) =>
      channelRow(ch, {
        active: ch.key === P.item.key,
        sub: ch.key === P.item.key ? t('player.nowPlaying') : undefined,
        onOpen: (c) => c.key !== P.item.key && openPlayer(c, { list: P.list, expand: false }),
      }),
    { batch: 30 },
  );
}

function fillDrawer() {
  if (P.drawerHandle) P.drawerHandle.destroy();
  P.drawerHandle = renderZapList(els.drawerList);
  els.drawerList.scrollTop = 0;
}

function toggleDrawer(force) {
  const open = force != null ? force : !P.root.classList.contains('drawer-open');
  if (open === P.root.classList.contains('drawer-open')) return;
  P.root.classList.toggle('drawer-open', open);
  if (open) {
    fillDrawer();
    showControls(true);
  } else {
    if (P.drawerHandle) P.drawerHandle.destroy();
    P.drawerHandle = null;
    els.drawerList.replaceChildren();
    scheduleHide();
  }
}

async function loadEpg() {
  const token = ++P.epgToken;
  const it = P.item;
  if (!it || it.kind !== 'live') return;
  const src = getSource(it.sid);
  if (!src || src.type !== 'xtream' || it.url) return;
  let list;
  const cached = epgCache.get(it.key);
  if (cached && Date.now() - cached.at < 5 * 60000) list = cached.list;
  else {
    try {
      list = await clientFor(src).shortEpg(it.id, 4, { timeout: 12000 });
      epgCache.set(it.key, { at: Date.now(), list });
      if (epgCache.size > 80) epgCache.delete(epgCache.keys().next().value);
    } catch {
      return;
    }
  }
  if (token !== P.epgToken || !els.epg || !list.length) return;
  const now = Date.now();
  const cur = list.find((p) => p.start <= now && p.end > now);
  const upcoming = list.filter((p) => p.start > now).slice(0, 2);
  const hm = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const nodes = [];
  if (cur) {
    const frac = (now - cur.start) / (cur.end - cur.start);
    nodes.push(
      h(
        'div',
        { class: 'epg-now' },
        h('div', { class: 'epg-label', text: t('epg.now') }),
        h('div', { class: 'epg-title', text: cur.title }),
        h('div', { class: 'epg-time' }, h('bdi', { dir: 'ltr', text: hm(cur.start) + ' – ' + hm(cur.end) })),
        h('div', { class: 'pbar static' }, h('i', { style: { width: Math.round(frac * 100) + '%' } })),
        cur.desc ? h('p', { class: 'epg-desc', text: cur.desc }) : null,
      ),
    );
    els.sub.textContent = cur.title;
  }
  for (const p of upcoming) {
    nodes.push(h('div', { class: 'epg-next' }, h('span', { class: 'epg-time', text: hm(p.start) }), h('span', { class: 'epg-next-title', text: p.title })));
  }
  setKids(els.epg, ...nodes);
}

/* ---------------------------------------------------------- media session */

function updateMediaSession() {
  if (!('mediaSession' in navigator) || !P.item) return;
  const it = P.item;
  const logo = safeUrl(it.logo);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: P.ep ? it.name + ' · ' + episodeTitle(P.ep) : it.name,
      artist: catName(it) || APP_NAME,
      album: APP_NAME,
      artwork: logo ? [{ src: logo }] : [],
    });
  } catch { /* unsupported artwork */ }
  const set = (action, fn) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn);
    } catch { /* unsupported action */ }
  };
  const many = P.list.length > 1;
  set('play', () => tryPlay());
  set('pause', () => video.pause());
  set('previoustrack', many ? () => zap(-1) : null);
  set('nexttrack', many ? () => zap(1) : null);
  set('seekbackward', seekable() ? () => seekBy(-10) : null);
  set('seekforward', seekable() ? () => seekBy(10) : null);
}
