// Player: queue, shuffle, repeat, autoplay of similar tracks, sleep timer,
// speed, resume of long items and lock-screen controls (Media Session).
// Two engines behind the same controls:
//  - a plain <audio> element (radio, podcasts, independent tracks, previews),
//    which keeps playing when the screen is locked;
//  - the official YouTube player for catalogue songs in full, shown in place
//    of the cover (YouTube stops when the screen is locked).

import { h, setKids, fmtTime, tint, safeUrl, copyText, isIOS } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { bus, settings, isLiked, toggleLike, pushHistory, setPosition, getPosition, flushPositions, keyOf } from './library.js';
import { music, radio } from './api.js';
import { deezer, freshPreview } from './deezer.js';
import { tone } from './color.js';
import { iconButton, registerOverlay, dismiss, overlayDepth, toast, openActions, lazyList } from './ui.js';
import { cover } from './cards.js';
import { YouTubeMedia, watchUrl } from './youtube.js';
import { findVideos, dropVideo, missReason, preferVideo, searchVideos } from './fulltrack.js';

const P = {
  queue: [],
  index: -1,
  order: null, // shuffled order of queue indices, or null
  shuffle: false,
  repeat: 'off', // off | all | one
  context: '',
  autoplay: true,
  status: 'idle', // idle | loading | playing | paused | error
  errors: 0,
  sleepAt: 0,
  sleepEnd: false, // stop at the end of the current item
  sleepTimer: 0,
  stallTimer: 0,
  lastSave: 0,
  overlay: null,
  scrubbing: false,
  started: false,
  refreshed: false, // the current preview address was renewed once already
  ticket: 0, // changes with every load, so late answers are ignored
  dockClosed: false, // the listener closed the small video card
  hiddenWhilePlaying: false,
  lockNoted: false,
  audioReady: false, // the <audio> element played once (iOS lets it play again)
};

let audio = null;
let yt = null;
let media = null; // the engine in use: audio or yt
const els = {};

const cur = () => P.queue[P.index] || null;
const isLive = () => !!(cur() && cur().live);
const pos = () => (P.order ? P.order.indexOf(P.index) : P.index);
const at = (p) => (P.order ? P.order[p] : p);
const onVideo = () => media === yt && !!yt.src;

/** Catalogue songs play in full through YouTube unless the listener chose previews. */
export const wantsVideo = (it) => !!it && it.type === 'track' && it.source === 'deezer' && settings.fullTracks !== false && !it.noVideo;

/* ------------------------------------------------------------------ build */

export function initPlayer() {
  audio = new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  audio.setAttribute('x-webkit-airplay', 'allow');
  document.body.appendChild(audio);
  yt = new YouTubeMedia();
  media = audio;

  buildMini();
  buildFull();
  buildDock();

  // Both engines report to the same handlers; only the one in use counts.
  const on = (n, fn) => {
    for (const m of [audio, yt]) m.addEventListener(n, (e) => m === media && fn(e));
  };
  audio.addEventListener('playing', () => (P.audioReady = true));
  on('playing', () => {
    P.errors = 0;
    clearTimeout(P.stallTimer);
    setStatus('playing');
    const it = cur();
    if (it && !P.started) {
      P.started = true;
      pushHistory(it);
      if (it.type === 'radio') radio.click(it.id);
    }
  });
  on('pause', () => {
    if (P.status === 'playing' || P.status === 'loading') setStatus('paused');
    savePosition(true);
  });
  on('waiting', () => {
    if (P.status === 'playing') setStatus('loading');
    // A live radio that stays silent is reconnected.
    clearTimeout(P.stallTimer);
    if (isLive()) P.stallTimer = setTimeout(() => P.status === 'loading' && reconnect(), 12000);
  });
  on('timeupdate', onTime);
  on('durationchange', drawTime);
  on('loadedmetadata', onMeta);
  on('ended', () => onEnded());
  on('error', onError);
  audio.addEventListener('webkitplaybacktargetavailabilitychanged', (e) => {
    P.airplay = e.availability === 'available';
    drawTools();
  });
  yt.addEventListener('blocked', () => media === yt && onBlocked());
  yt.addEventListener('unblocked', () => (els.tap.hidden = true));

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      savePosition(true);
      P.hiddenWhilePlaying = onVideo() && isPlaying();
    } else if (P.hiddenWhilePlaying) {
      P.hiddenWhilePlaying = false;
      // iOS stops videos when the screen locks: say so, once.
      setTimeout(() => {
        if (!onVideo() || !yt.paused) return;
        setStatus('paused');
        if (P.lockNoted) return;
        P.lockNoted = true;
        toast(t('yt.locked'), { icon: 'info', duration: 6000, action: { label: t('p.play'), fn: () => play() } });
      }, 700);
    }
  });
  window.addEventListener('pagehide', () => savePosition(true));
  bus.on('likes', drawLike);
}

function buildMini() {
  els.miniArt = h('div', { class: 'mini-art' });
  els.miniTitle = h('div', { class: 'mini-title' });
  els.miniSub = h('div', { class: 'mini-sub' });
  els.miniPlay = iconButton('play', t('p.play'), (e) => (e.stopPropagation(), toggle()), 'ghost mini-btn');
  els.miniNext = iconButton('next', t('p.next'), (e) => (e.stopPropagation(), next()), 'ghost mini-btn');
  els.miniBar = h('i');
  els.mini = h(
    'div',
    { class: 'mini', hidden: true, role: 'button', tabindex: '0', 'aria-label': t('p.open'), onclick: () => openFull() },
    els.miniArt,
    h('div', { class: 'mini-text' }, els.miniTitle, els.miniSub),
    els.miniPlay,
    els.miniNext,
    h('div', { class: 'mini-progress' }, els.miniBar),
  );
  enableSwipeUp(els.mini);
  document.getElementById('mini-host').appendChild(els.mini);
}

function buildFull() {
  els.bg = h('div', { class: 'np-bg' });
  els.art = h('div', { class: 'np-art' });
  els.title = h('h2', { class: 'np-title' });
  els.artist = h('button', { class: 'np-artist', type: 'button', onclick: () => openArtist() });
  els.like = iconButton('heart', t('a.like'), () => cur() && toggleLike(cur()), 'ghost np-like');
  els.seek = h('input', { class: 'np-seek', type: 'range', min: '0', max: '1000', value: '0', step: '1', 'aria-label': t('p.seek') });
  els.seek.addEventListener('input', () => {
    P.scrubbing = true;
    if (isFinite(media.duration)) els.tCur.textContent = fmtTime((els.seek.value / 1000) * media.duration);
    paintSeek();
  });
  els.seek.addEventListener('change', () => {
    if (isFinite(media.duration)) media.currentTime = (els.seek.value / 1000) * media.duration;
    P.scrubbing = false;
  });
  for (const ev of ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'blur']) els.seek.addEventListener(ev, () => setTimeout(() => (P.scrubbing = false), 300));
  els.tCur = h('span', { class: 'np-time', text: '0:00' });
  els.tDur = h('span', { class: 'np-time', text: '0:00' });
  els.live = h('div', { class: 'np-live' }, h('i'), t('p.live'));
  els.timeline = h('div', { class: 'np-timeline' }, els.seek, h('div', { class: 'np-times' }, els.tCur, els.tDur));

  els.shuffle = iconButton('shuffle', t('p.shuffle'), toggleShuffle, 'ghost np-side');
  els.prev = iconButton('prev', t('p.prev'), prev, 'ghost np-skip');
  els.back = iconButton('back15', t('p.back'), () => seekBy(-15), 'ghost np-skip');
  els.play = h('button', { class: 'np-play', type: 'button', 'aria-label': t('p.play'), onclick: toggle }, icon('play'));
  els.fwd = iconButton('fwd30', t('p.fwd'), () => seekBy(30), 'ghost np-skip');
  els.next = iconButton('next', t('p.next'), next, 'ghost np-skip');
  els.repeat = iconButton('repeat', t('p.repeat'), cycleRepeat, 'ghost np-side');

  els.timer = iconButton('timer', t('p.sleep'), openSleep, 'ghost np-tool');
  els.speed = h('button', { class: 'np-speed', type: 'button', onclick: openSpeed, 'aria-label': t('p.speed') }, '1×');
  els.air = iconButton('airplay', 'AirPlay', () => {
    try {
      audio.webkitShowPlaybackTargetPicker();
    } catch { /* not available */ }
  }, 'ghost np-tool');
  els.air.hidden = true;
  els.videoBtn = iconButton('video', t('yt.options'), () => videoMenu(), 'ghost np-tool');
  els.videoBtn.hidden = true;
  els.queueBtn = iconButton('queue', t('p.queue'), openQueue, 'ghost np-tool');
  els.ctx = h('div', { class: 'np-context' });
  // Under the cover: "Full track · YouTube", or "30 s preview · Full track".
  els.fullBadge = h('span', { class: 'np-full-badge' });
  els.fullText = h('span');
  els.fullIcon = h('span', { class: 'np-full-ic' });
  els.full30 = h('button', { class: 'np-full', type: 'button', onclick: () => pillTap() }, els.fullBadge, els.fullText, els.fullIcon);
  els.tap = h('p', { class: 'np-tap', hidden: true, text: t('yt.tap') });
  // Place of the YouTube video in the full player (the video floats over it).
  els.poster = h('img', { alt: '', referrerpolicy: 'no-referrer' });
  els.poster.addEventListener('error', () => (els.poster.hidden = true));
  els.video = h('div', { class: 'np-video' }, els.poster, h('span', { class: 'np-video-wait' }));

  els.full = h(
    'div',
    { class: 'np', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': t('p.nowPlaying') },
    els.bg,
    h(
      'div',
      { class: 'np-inner' },
      h(
        'header',
        { class: 'np-head' },
        iconButton('chevronDown', t('p.close'), () => closeFull(), 'ghost'),
        els.ctx,
        iconButton('more', t('a.more'), () => cur() && bus.emit('menu', { item: cur(), from: 'player' }), 'ghost'),
      ),
      els.art,
      els.tap,
      h('div', { class: 'np-meta' }, h('div', { class: 'np-texts' }, els.title, els.artist), els.like),
      els.live,
      els.timeline,
      els.full30,
      h('div', { class: 'np-controls' }, els.shuffle, els.prev, els.back, els.play, els.fwd, els.next, els.repeat),
      h('div', { class: 'np-tools' }, els.timer, els.speed, els.air, els.videoBtn, els.queueBtn),
    ),
  );
  enableSwipeDown(els.full);
  document.body.appendChild(els.full);
}

/** Buttons next to the small video card shown while browsing; drag it to any corner. */
function buildDock() {
  const grip = h('span', { class: 'yt-dock-btn yt-dock-grip', role: 'img', 'aria-label': t('yt.move') }, icon('grip'));
  const bar = h(
    'div',
    { class: 'yt-dock-bar' },
    grip,
    iconButton('expand', t('yt.expand'), () => openFull(), 'soft yt-dock-btn'),
    iconButton('close', t('yt.closeVideo'), () => {
      P.dockClosed = true;
      media.pause();
      placeVideo();
    }, 'soft yt-dock-btn'),
  );
  yt.host.appendChild(bar);
  setCorner(localStorage.getItem('fm:dock') || (document.documentElement.dir === 'rtl' ? 'bl' : 'br'));
  enableDockDrag(grip);
  // Video cards stay above pages but below menus opened over them.
  const layer = document.getElementById('overlays');
  if (layer) new MutationObserver(() => placeVideo()).observe(layer, { childList: true });
}

function setCorner(c) {
  if (!/^(tl|tr|bl|br)$/.test(c)) c = 'br';
  for (const k of ['tl', 'tr', 'bl', 'br']) yt.host.classList.toggle('corner-' + k, k === c);
  yt.host.classList.toggle('corner-top', c[0] === 't');
}

/** Drag the card by its handle; on release it settles in the nearest corner. */
function enableDockDrag(grip) {
  let sx = 0;
  let sy = 0;
  let id = null;
  grip.addEventListener('pointerdown', (e) => {
    id = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    grip.setPointerCapture(id);
    yt.host.classList.add('dragging');
  });
  grip.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    yt.host.style.translate = e.clientX - sx + 'px ' + (e.clientY - sy) + 'px';
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    const r = yt.host.getBoundingClientRect();
    yt.host.classList.remove('dragging');
    yt.host.style.removeProperty('translate');
    const c = (r.top + r.height / 2 < innerHeight / 2 ? 't' : 'b') + (r.left + r.width / 2 < innerWidth / 2 ? 'l' : 'r');
    setCorner(c);
    localStorage.setItem('fm:dock', c);
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

/**
 * Where the video is: over the cover in the full player, in the small card
 * while browsing, or nowhere (another kind of item plays).
 */
function placeVideo() {
  if (!yt) return;
  const video = onVideo();
  els.full.classList.toggle('has-video', video);
  if (!video) return yt.place('off');
  if (P.overlay) {
    yt.place('full', els.video);
    yt.setLayer(Number(els.full.style.zIndex || 300) + 1);
    return;
  }
  if (P.dockClosed) return yt.place('off');
  yt.place('dock');
  const layers = [...document.querySelectorAll('#overlays > .overlay')];
  const top = layers[layers.length - 1];
  if (!top) return yt.setLayer(90);
  const z = Number(top.style.zIndex) || 102;
  yt.setLayer(top.classList.contains('is-page') ? z + 1 : z - 1);
}

/* --------------------------------------------------------------- queueing */

/**
 * Play a list starting at `start`. Must be called from a tap: that is what
 * lets iOS start the sound.
 */
export function playList(items, start = 0, { context = '', shuffle } = {}) {
  const list = (items || []).filter((x) => x && x.src);
  if (!list.length) return;
  P.queue = list.slice();
  P.context = context;
  P.shuffle = shuffle != null ? shuffle : P.shuffle && list.length > 1;
  P.index = Math.max(0, Math.min(start, list.length - 1));
  P.order = P.shuffle ? shuffled(P.queue.length, P.index) : null;
  load(true);
}

export function playItem(item, opts) {
  playList([item], 0, opts);
}

export function playNext(item) {
  if (!cur()) return playItem(item);
  P.queue.splice(P.index + 1, 0, item);
  if (P.order) {
    P.order = P.order.map((i) => (i > P.index ? i + 1 : i));
    P.order.splice(pos() + 1, 0, P.index + 1);
  }
  toast(t('toast.next'), { icon: 'queue', duration: 1800 });
  drawUpNext();
}

export function addToQueue(item) {
  if (!cur()) return playItem(item);
  P.queue.push(item);
  if (P.order) P.order.push(P.queue.length - 1);
  toast(t('toast.queued'), { icon: 'queue', duration: 1800 });
  drawUpNext();
}

export const current = () => cur();
export const isCurrent = (it) => !!cur() && keyOf(cur()) === keyOf(it);
export const isPlaying = () => P.status === 'playing' || P.status === 'loading';

function shuffled(n, first) {
  const rest = [];
  for (let i = 0; i < n; i++) if (i !== first) rest.push(i);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
}

/* ---------------------------------------------------------------- playback */

function load(autoplay) {
  const it = cur();
  if (!it) return;
  P.started = false;
  P.refreshed = false;
  const ticket = ++P.ticket;
  clearTimeout(P.stallTimer);
  els.tap.hidden = true;
  setStatus('loading');
  if (wantsVideo(it)) {
    primeAudio(it);
    use(yt);
    draw();
    updateSession();
    return loadVideo(it, autoplay, ticket);
  }
  use(audio);
  const src = safeUrl(it.src);
  if (!src) return onError();
  audio.src = src;
  audio.playbackRate = it.type === 'episode' ? Number(localStorage.getItem('fm:speed') || 1) : 1;
  draw();
  updateSession();
  if (autoplay) play();
}

/** Switch engines: the other one stops. */
function use(m) {
  if (media === m) return;
  if (m === yt) {
    audio.pause();
    audio.removeAttribute('src');
    try {
      audio.load();
    } catch { /* nothing loaded */ }
  } else yt.stop();
  media = m;
  placeVideo();
}

/**
 * iOS lets an <audio> element play later only if it first played inside a
 * tap. When a song is about to be looked up on YouTube, play its preview
 * silently for an instant, so that it can still be the fallback.
 */
function primeAudio(it) {
  if (P.audioReady || !safeUrl(it.src)) return;
  try {
    audio.muted = true;
    audio.src = safeUrl(it.src);
    const p = audio.play();
    const done = () => {
      if (media === yt) {
        audio.pause();
        audio.removeAttribute('src');
      }
      audio.muted = false;
    };
    if (p && p.then) p.then(done, done);
    else done();
  } catch {
    audio.muted = false;
  }
}

async function loadVideo(it, autoplay, ticket) {
  let list = [];
  try {
    list = await findVideos(it);
  } catch {
    list = [];
  }
  if (ticket !== P.ticket) return;
  if (!list.length) return fallBack(it, missReason() === 'offline' ? 'yt.offline' : 'yt.notFound');
  it.videos = list;
  it.videoAt = 0;
  P.dockClosed = false;
  const saved = getPosition(it);
  yt.load(list[0].id, { autoplay, start: saved && saved.pos > 30 && saved.dur > 1200 ? saved.pos : 0 });
  placeVideo();
  drawPill();
  prefetchNext();
}

/** No video: play the 30-second preview instead, and say why. */
function fallBack(it, why) {
  if (cur() !== it) return;
  it.noVideo = true;
  use(audio);
  draw();
  const src = safeUrl(it.src);
  if (!src) return giveUp(it);
  audio.src = src;
  play();
  const action = why === 'yt.offline' && !settings.ytKey ? { label: t('yt.addKey'), fn: () => bus.emit('ytkey') } : why === 'yt.notFound' ? { label: t('yt.choose'), fn: () => chooseVideo(it) } : null;
  toast(t(why), { icon: 'alert', duration: 4200, action });
}

/** Look the next song up in advance, so that it starts at once. */
function prefetchNext() {
  const p = pos();
  const nx = p < P.queue.length - 1 ? P.queue[at(p + 1)] : null;
  if (nx && wantsVideo(nx)) setTimeout(() => findVideos(nx).catch(() => {}), 5000);
}

function onBlocked() {
  // iOS: the first video must be started by a tap on the video itself.
  setStatus('paused');
  els.tap.hidden = false;
  if (!P.overlay) toast(t('yt.tap'), { icon: 'video', duration: 4500, action: { label: t('yt.expand'), fn: () => openFull() } });
}

function play() {
  if (media === yt) {
    P.dockClosed = false;
    placeVideo();
  }
  const p = media.play();
  if (p && p.catch) {
    p.catch((e) => {
      if (e && e.name === 'NotAllowedError') setStatus('paused');
    });
  }
}

export function toggle() {
  if (!cur()) return;
  if (media === yt && !yt.src) return; // still looking the song up
  if (media.paused) {
    // A live radio paused for a while is stale: reconnect to the live edge.
    if (isLive() && P.pausedAt && Date.now() - P.pausedAt > 15000) return reconnect();
    play();
  } else media.pause();
}

/** Play this song in full here (it was a preview, or another video is wanted). */
export function playFull(it) {
  it.noVideo = false;
  if (isCurrent(it)) {
    const c = cur();
    c.noVideo = false;
    return load(true);
  }
  playItem(it);
}

function reconnect() {
  const it = cur();
  if (!it) return;
  const t0 = audio.src;
  audio.src = '';
  audio.src = t0 || safeUrl(it.src);
  play();
}

export function next(auto) {
  if (!cur()) return;
  if (auto && P.repeat === 'one') {
    media.currentTime = 0;
    return play();
  }
  savePosition(true);
  const p = pos();
  if (p < P.queue.length - 1) {
    P.index = at(p + 1);
    return load(true);
  }
  if (P.repeat === 'all' && P.queue.length > 1) {
    P.index = at(0);
    return load(true);
  }
  // End of the list: keep the music going with similar tracks.
  if (P.autoplay && cur().type === 'track') return extend();
  if (auto) setStatus('paused');
}

async function extend() {
  const last = cur();
  try {
    const more = last.source === 'deezer' && last.artistId ? await deezer.mix(last.artistId) : await music.trending({ genre: last.genre || undefined, time: 'month', limit: 40 });
    const known = new Set(P.queue.map(keyOf));
    const fresh = more.filter((x) => !known.has(keyOf(x))).slice(0, 20);
    if (!fresh.length) return setStatus('paused');
    const startAt = P.queue.length;
    P.queue.push(...fresh);
    if (P.order) for (let i = startAt; i < P.queue.length; i++) P.order.push(i);
    P.index = at(pos() + 1);
    toast(t('toast.autoplay'), { icon: 'wave', duration: 2600 });
    load(true);
  } catch {
    setStatus('paused');
  }
}

export function prev() {
  if (!cur()) return;
  if (!isLive() && media.currentTime > 4) {
    media.currentTime = 0;
    return;
  }
  const p = pos();
  if (p > 0) {
    savePosition(true);
    P.index = at(p - 1);
    load(true);
  } else media.currentTime = 0;
}

function seekBy(d) {
  if (!isFinite(media.duration)) return;
  media.currentTime = Math.max(0, Math.min(media.duration - 1, media.currentTime + d));
}

function jump(queueIndex) {
  savePosition(true);
  P.index = queueIndex;
  load(true);
}

function onEnded() {
  savePosition(true);
  if (P.sleepEnd) {
    P.sleepEnd = false;
    setStatus('paused');
    drawSleep();
    return;
  }
  if (isLive()) return reconnect();
  next(true);
}

function onError(e) {
  const it = cur();
  if (!it) return;
  if (media === yt) return onVideoError(it, (e && e.detail) || {});
  if (!audio.src) return;
  // Preview addresses expire: ask for a fresh one before giving up.
  if (it.source === 'deezer' && !P.refreshed) {
    P.refreshed = true;
    freshPreview({ ...it, at: 0 }).then((fresh) => {
      if (cur() !== it || !fresh.src || fresh.src === it.src) return giveUp(it);
      it.src = fresh.src;
      it.at = Date.now();
      audio.src = safeUrl(fresh.src);
      play();
    });
    return;
  }
  giveUp(it);
}

/** A video refused to play here: try the next one found, then the preview. */
function onVideoError(it, { code }) {
  const list = it.videos || [];
  const i = it.videoAt || 0;
  const broken = code !== 'api' && code !== 153;
  if (broken && list[i]) dropVideo(it, list[i].id);
  if (broken && i + 1 < list.length) {
    it.videoAt = i + 1;
    yt.load(list[i + 1].id, { autoplay: true });
    return;
  }
  fallBack(it, broken ? 'yt.notFound' : 'yt.unavailable');
}

function giveUp(it) {
  P.errors++;
  setStatus('error');
  if (it.type === 'radio') toast(t('err.radio'), { icon: 'alert', duration: 3500 });
  else toast(t('err.track'), { icon: 'alert', duration: 2500 });
  // Skip what cannot be played, but never loop forever on a dead list.
  if (P.queue.length > 1 && P.errors < 4) setTimeout(() => cur() === it && next(true), 1200);
}

function onMeta() {
  const it = cur();
  drawTime();
  if (!it || it.live) return;
  const d = media.duration;
  // Episodes and long mixes start again where the listener stopped.
  if (it.type !== 'episode' && !(d > 1200)) return;
  const saved = getPosition(it);
  if (saved && saved.pos > 30 && isFinite(d) && saved.pos < d - 20) {
    if (media === audio) media.currentTime = saved.pos;
    toast(t('toast.resumed', { time: fmtTime(saved.pos) }), {
      icon: 'history',
      duration: 4500,
      action: { label: t('a.fromStart'), fn: () => (media.currentTime = 0) },
    });
  }
}

function onTime() {
  if (P.sleepAt && Date.now() >= P.sleepAt) {
    P.sleepAt = 0;
    fadeOut();
  }
  drawTime();
  if (Date.now() - P.lastSave > 5000) savePosition(false);
  const d = media.duration;
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && isFinite(d) && !isLive()) {
    try {
      navigator.mediaSession.setPositionState({ duration: d, position: Math.min(media.currentTime, d), playbackRate: media.playbackRate || 1 });
    } catch { /* ignore */ }
  }
}

function savePosition(flush) {
  const it = cur();
  if (!it || it.live || !isFinite(media.duration)) return;
  P.lastSave = Date.now();
  setPosition(it, media.currentTime, media.duration);
  if (flush) flushPositions();
}

function fadeOut() {
  const m = media;
  const start = m.volume;
  let step = 0;
  const id = setInterval(() => {
    step++;
    m.volume = Math.max(0, start * (1 - step / 20));
    if (step >= 20) {
      clearInterval(id);
      m.pause();
      m.volume = start;
      drawSleep();
      toast(t('toast.slept'), { icon: 'timer' });
    }
  }, 400);
}

/* ------------------------------------------------------------------ status */

function setStatus(s) {
  P.status = s;
  if (s === 'paused') P.pausedAt = Date.now();
  const playing = s === 'playing' || s === 'loading';
  setKids(els.play, icon(playing ? 'pause' : 'play'));
  els.play.setAttribute('aria-label', t(playing ? 'p.pause' : 'p.play'));
  els.play.classList.toggle('loading', s === 'loading');
  setKids(els.miniPlay, icon(playing ? 'pause' : 'play'));
  document.body.classList.toggle('is-playing', s === 'playing');
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch { /* ignore */ }
  }
  bus.emit('playstate', s);
}

/* --------------------------------------------------------------- drawing */

function draw() {
  const it = cur();
  if (!it) return;
  els.mini.hidden = false;
  document.body.classList.add('has-mini');
  setKids(els.miniArt, cover(it, 'xs'));
  els.miniTitle.textContent = it.title;
  els.miniSub.textContent = it.artist;
  if (wantsVideo(it)) {
    const art = safeUrl(it.art);
    els.poster.hidden = !art;
    if (art && els.poster.getAttribute('src') !== art) els.poster.src = art;
    if (els.art.firstChild !== els.video) setKids(els.art, els.video);
  } else setKids(els.art, cover(it, 'xl'));
  els.bg.replaceChildren();
  if (safeUrl(it.art)) {
    const img = h('img', { alt: '', src: safeUrl(it.art), referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.remove());
    els.bg.appendChild(img);
  }
  const colours = tint(it.title + it.artist);
  for (const k in colours) els.full.style.setProperty(k, colours[k]);
  tone(els.full, it.art, colours['--h']);
  drawPill();
  els.title.textContent = it.title;
  els.artist.textContent = it.artist;
  els.artist.disabled = !(it.type === 'track' && it.artistId) && !(it.type === 'episode' && it.podcastId);
  els.ctx.textContent = P.context || t('kind.' + it.type);
  const live = !!it.live;
  els.full.classList.toggle('is-live', live);
  els.full.classList.toggle('is-episode', it.type === 'episode');
  els.live.hidden = !live;
  els.timeline.hidden = live;
  els.shuffle.hidden = live || it.type === 'episode';
  els.repeat.hidden = live || it.type === 'episode';
  els.back.hidden = it.type !== 'episode';
  els.fwd.hidden = it.type !== 'episode';
  els.speed.hidden = it.type !== 'episode';
  els.speed.textContent = (media.playbackRate || 1) + '×';
  els.prev.hidden = it.type === 'episode' && P.queue.length < 2;
  els.next.hidden = it.type === 'episode' && P.queue.length < 2;
  drawLike();
  drawModes();
  drawSleep();
  drawTime();
  drawUpNext();
  placeVideo();
}

/** The line under the cover says how the song plays: in full, or as a preview. */
function drawPill() {
  const it = cur();
  if (!it) return;
  const catalogue = it.type === 'track' && it.source === 'deezer';
  const full = catalogue && media === yt;
  const preview = catalogue && media === audio && !!it.preview;
  els.full30.hidden = !full && !preview;
  els.full30.classList.toggle('is-yt', full);
  els.fullBadge.textContent = full ? t('yt.badge') : t('p.preview');
  els.fullText.textContent = full ? (onVideo() ? 'YouTube' : t('yt.searching')) : t('full.title');
  setKids(els.fullIcon, icon(full ? 'more' : 'chevronRight', 'flip-rtl'));
  els.mini.classList.toggle('is-preview', preview);
  drawTools();
}

function drawTools() {
  if (!els.air) return;
  els.air.hidden = !P.airplay || media === yt;
  els.videoBtn.hidden = !onVideo();
}

function pillTap() {
  const it = cur();
  if (!it) return;
  if (media === yt) return videoMenu();
  bus.emit('full', it);
}

/** What can be done with the video of the current song. */
function videoMenu() {
  const it = cur();
  if (!it || media !== yt) return;
  const v = (it.videos || [])[it.videoAt || 0];
  openActions({
    title: it.title,
    subtitle: t('yt.about'),
    actions: [
      { label: t('yt.choose'), icon: 'search', onSelect: () => chooseVideo(it) },
      v ? { label: t('yt.open'), icon: 'external', now: true, onSelect: () => (media.pause(), window.open(watchUrl(v.id), '_blank', 'noopener')) } : null,
      it.src ? { label: t('yt.usePreview'), icon: 'headphones', hint: t('yt.usePreviewHint'), onSelect: () => ((it.noVideo = true), load(true)) } : null,
    ],
  });
}

/** "Not the right video?": the listener picks among YouTube's results. */
async function chooseVideo(it) {
  const wait = toast(t('yt.searching'), { icon: 'search', duration: 8000 });
  let found = [];
  try {
    found = await searchVideos(it);
  } catch {
    found = [];
  }
  wait.close();
  if (!found.length) {
    toast(t(settings.ytKey ? 'yt.none' : 'yt.noneKey'), { icon: 'alert', duration: 5000, action: settings.ytKey ? null : { label: t('yt.addKey'), fn: () => bus.emit('ytkey') } });
    return;
  }
  const playing = (it.videos || [])[it.videoAt || 0];
  openActions({
    title: t('yt.chooseTitle'),
    subtitle: it.artist + ' — ' + it.title,
    actions: found.map((c) => ({
      label: c.title,
      hint: [c.channel, c.seconds ? fmtTime(c.seconds) : ''].filter(Boolean).join(' · '),
      icon: 'video',
      checked: !!playing && playing.id === c.id && media === yt,
      onSelect: () => {
        preferVideo(it, c);
        if (isCurrent(it)) {
          const now = cur();
          now.noVideo = false;
          now.videos = [c, ...(now.videos || []).filter((x) => x.id !== c.id)];
          now.videoAt = 0;
          if (media === yt) {
            P.started = false;
            yt.load(c.id, { autoplay: true });
            drawPill();
          } else load(true);
        }
      },
    })),
  });
}

function drawLike() {
  const it = cur();
  if (!it) return;
  const on = isLiked(it);
  setKids(els.like, icon(on ? 'heartFill' : 'heart'));
  els.like.classList.toggle('on', on);
  els.like.setAttribute('aria-pressed', on ? 'true' : 'false');
}

function drawModes() {
  els.shuffle.classList.toggle('on', P.shuffle);
  els.shuffle.setAttribute('aria-pressed', P.shuffle ? 'true' : 'false');
  setKids(els.repeat, icon(P.repeat === 'one' ? 'repeatOne' : 'repeat'));
  els.repeat.classList.toggle('on', P.repeat !== 'off');
}

function drawSleep() {
  els.timer.classList.toggle('on', !!P.sleepAt || P.sleepEnd);
}

function drawTime() {
  const d = media.duration;
  const c = media.currentTime || 0;
  const frac = isFinite(d) && d > 0 ? c / d : 0;
  els.miniBar.style.width = isLive() ? '100%' : (frac * 100).toFixed(2) + '%';
  els.mini.classList.toggle('live', isLive());
  if (P.scrubbing || isLive()) return;
  els.seek.value = String(Math.round(frac * 1000));
  els.tCur.textContent = fmtTime(c);
  els.tDur.textContent = isFinite(d) ? '-' + fmtTime(Math.max(0, d - c)) : '';
  paintSeek();
}

function paintSeek() {
  els.seek.style.setProperty('--p', (els.seek.value / 10).toFixed(1) + '%');
}

function drawUpNext() {
  els.queueBtn.classList.toggle('on', P.queue.length - pos() - 1 > 0);
}

/* ------------------------------------------------------------ full screen */

export function openFull() {
  if (!cur() || P.overlay) return;
  els.full.hidden = false;
  els.full.style.zIndex = String(100 + overlayDepth() * 2 + 2);
  requestAnimationFrame(() => requestAnimationFrame(() => els.full.classList.add('open')));
  P.overlay = registerOverlay({
    _close() {
      P.overlay = null;
      els.full.classList.remove('open');
      setTimeout(() => {
        if (P.overlay) return;
        els.full.hidden = true;
        placeVideo();
      }, 380);
    },
  });
  placeVideo();
}

export function closeFull() {
  return P.overlay ? dismiss(P.overlay) : Promise.resolve();
}

function openArtist() {
  const it = cur();
  if (!it) return;
  closeFull().then(() => {
    if (it.type === 'track' && it.artistId) bus.emit('open', { type: 'artist', source: it.source, id: it.artistId, title: it.artist });
    else if (it.type === 'episode' && it.podcastId) bus.emit('open', { type: 'podcast', id: it.podcastId, title: it.artist, art: it.art });
  });
}

function enableSwipeDown(el) {
  let sy = 0;
  let sx = 0;
  let on = false;
  el.addEventListener('touchstart', (e) => {
    on = e.touches.length === 1 && !e.target.closest('input');
    sy = e.touches[0].clientY;
    sx = e.touches[0].clientX;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (!on) return;
    const dy = e.changedTouches[0].clientY - sy;
    const dx = e.changedTouches[0].clientX - sx;
    if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) closeFull();
  }, { passive: true });
}

function enableSwipeUp(el) {
  let sy = 0;
  let sx = 0;
  el.addEventListener('touchstart', (e) => {
    sy = e.touches[0].clientY;
    sx = e.touches[0].clientX;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    const dy = e.changedTouches[0].clientY - sy;
    const dx = e.changedTouches[0].clientX - sx;
    if (dy < -40 && Math.abs(dy) > Math.abs(dx)) openFull();
    else if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      // Swipe the mini player sideways to change track, as in music apps.
      if ((dx < 0) !== (document.documentElement.dir === 'rtl')) next();
      else prev();
    }
  }, { passive: true });
}

/* -------------------------------------------------------- modes and sheets */

function toggleShuffle() {
  P.shuffle = !P.shuffle;
  P.order = P.shuffle ? shuffled(P.queue.length, P.index) : null;
  drawModes();
  toast(t(P.shuffle ? 'toast.shuffleOn' : 'toast.shuffleOff'), { icon: 'shuffle', duration: 1500 });
}

function cycleRepeat() {
  P.repeat = P.repeat === 'off' ? 'all' : P.repeat === 'all' ? 'one' : 'off';
  drawModes();
  toast(t('toast.repeat.' + P.repeat), { icon: P.repeat === 'one' ? 'repeatOne' : 'repeat', duration: 1500 });
}

function openSleep() {
  const set = (min) => () => {
    P.sleepEnd = false;
    P.sleepAt = min ? Date.now() + min * 60000 : 0;
    drawSleep();
    if (min) toast(t('toast.sleep', { n: min }), { icon: 'timer' });
  };
  const left = P.sleepAt ? Math.max(1, Math.round((P.sleepAt - Date.now()) / 60000)) : 0;
  openActions({
    title: t('p.sleep'),
    subtitle: left ? t('p.sleepLeft', { n: left }) : P.sleepEnd ? t('p.sleepEnd') : '',
    actions: [
      { label: t('p.min', { n: 15 }), onSelect: set(15) },
      { label: t('p.min', { n: 30 }), onSelect: set(30) },
      { label: t('p.min', { n: 45 }), onSelect: set(45) },
      { label: t('p.min', { n: 60 }), onSelect: set(60) },
      isLive() ? null : { label: t('p.sleepEnd'), checked: P.sleepEnd, onSelect: () => ((P.sleepAt = 0), (P.sleepEnd = true), drawSleep()) },
      left || P.sleepEnd ? { label: t('p.sleepOff'), danger: true, onSelect: () => ((P.sleepEnd = false), set(0)()) } : null,
    ],
  });
}

function openSpeed() {
  const speeds = [0.8, 1, 1.2, 1.5, 1.75, 2];
  openActions({
    title: t('p.speed'),
    actions: speeds.map((s) => ({
      label: s + '×',
      checked: media.playbackRate === s,
      onSelect: () => {
        media.playbackRate = s;
        localStorage.setItem('fm:speed', String(s));
        els.speed.textContent = s + '×';
      },
    })),
  });
}

function openQueue() {
  const body = h('div', { class: 'queue' });
  let sheetApi = null;
  const draw = () => {
    const p = pos();
    const upcoming = [];
    for (let i = p + 1; i < P.queue.length; i++) upcoming.push(at(i));
    const it = cur();
    const now = h('div', { class: 'queue-now' }, h('div', { class: 'section-label', text: t('p.nowPlaying') }), it ? queueRow(it, -1) : null);
    const list = h('div', { class: 'queue-list' });
    body.replaceChildren(now, h('div', { class: 'section-label', text: upcoming.length ? t('p.upNext') : t('p.queueEmpty') }), list);
    lazyList(list, upcoming, (qi) => queueRow(P.queue[qi], qi), { batch: 40 });
  };
  const queueRow = (it, qi) =>
    h(
      'div',
      { class: 'qrow' + (qi === -1 ? ' now' : '') },
      h('button', { class: 'qrow-main', type: 'button', onclick: () => qi >= 0 && (jump(qi), draw()) }, cover(it, 'xs'), h('span', { class: 'qrow-text' }, h('span', { class: 'qrow-title', text: it.title }), h('span', { class: 'qrow-sub', text: it.artist }))),
      qi >= 0
        ? iconButton('close', t('a.remove'), () => {
            removeAt(qi);
            draw();
          }, 'ghost')
        : null,
    );
  draw();
  bus.emit('sheet', { title: t('p.queue'), body, onOpen: (api) => (sheetApi = api) });
  void sheetApi;
}

function removeAt(qi) {
  if (qi === P.index) return;
  P.queue.splice(qi, 1);
  if (qi < P.index) P.index--;
  if (P.order) P.order = P.order.filter((i) => i !== qi).map((i) => (i > qi ? i - 1 : i));
  drawUpNext();
}

/* ------------------------------------------------------------- lock screen */

function updateSession() {
  if (!('mediaSession' in navigator)) return;
  const it = cur();
  const art = safeUrl(it.art);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: it.title,
      artist: it.artist,
      album: P.context || 'Flux Music',
      artwork: art ? [{ src: art, sizes: '512x512' }] : [{ src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }],
    });
  } catch { /* unsupported artwork */ }
  const set = (a, fn) => {
    try {
      navigator.mediaSession.setActionHandler(a, fn);
    } catch { /* unsupported action */ }
  };
  set('play', () => play());
  set('pause', () => media.pause());
  set('previoustrack', () => prev());
  set('nexttrack', () => next());
  const seekable = !it.live;
  set('seekbackward', seekable ? (d) => seekBy(-((d && d.seekOffset) || 15)) : null);
  set('seekforward', seekable ? (d) => seekBy((d && d.seekOffset) || 30) : null);
  set('seekto', seekable ? (d) => d && isFinite(d.seekTime) && (media.currentTime = d.seekTime) : null);
}

export async function shareItem(it) {
  const url = it.link || it.homepage || it.src || '';
  if (!url) return;
  if (navigator.share && isIOS) {
    try {
      await navigator.share({ title: it.title, text: it.artist, url });
      return;
    } catch { /* cancelled or refused */ }
  }
  toast(t((await copyText(url)) ? 'toast.copied' : 'toast.copyFailed'), { icon: 'copy' });
}
