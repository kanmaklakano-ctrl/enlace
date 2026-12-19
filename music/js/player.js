// Audio player: queue, shuffle, repeat, autoplay of similar tracks, sleep
// timer, speed, resume of long items, lock-screen controls (Media Session)
// and background playback (a plain <audio> element keeps playing when the
// screen is locked or another app is in front).

import { h, setKids, fmtTime, tint, safeUrl, copyText, isIOS } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { bus, isLiked, toggleLike, pushHistory, setPosition, getPosition, flushPositions, keyOf } from './library.js';
import { music, radio } from './api.js';
import { deezer, freshPreview } from './deezer.js';
import { tone } from './color.js';
import { iconButton, registerOverlay, dismiss, overlayDepth, toast, openActions, lazyList } from './ui.js';
import { cover } from './cards.js';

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
};

let audio = null;
const els = {};

const cur = () => P.queue[P.index] || null;
const isLive = () => !!(cur() && cur().live);
const pos = () => (P.order ? P.order.indexOf(P.index) : P.index);
const at = (p) => (P.order ? P.order[p] : p);

/* ------------------------------------------------------------------ build */

export function initPlayer() {
  audio = new Audio();
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  audio.setAttribute('x-webkit-airplay', 'allow');
  document.body.appendChild(audio);

  buildMini();
  buildFull();

  const on = (n, fn) => audio.addEventListener(n, fn);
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
  on('webkitplaybacktargetavailabilitychanged', (e) => (els.air.hidden = e.availability !== 'available'));

  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && savePosition(true));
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
    if (isFinite(audio.duration)) els.tCur.textContent = fmtTime((els.seek.value / 1000) * audio.duration);
    paintSeek();
  });
  els.seek.addEventListener('change', () => {
    if (isFinite(audio.duration)) audio.currentTime = (els.seek.value / 1000) * audio.duration;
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
  els.queueBtn = iconButton('queue', t('p.queue'), openQueue, 'ghost np-tool');
  els.ctx = h('div', { class: 'np-context' });
  els.full30 = h('button', { class: 'np-full', type: 'button', onclick: () => cur() && bus.emit('full', cur()) }, h('span', { class: 'np-full-badge', text: t('p.preview') }), h('span', { text: t('full.title') }), icon('external'));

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
      h('div', { class: 'np-meta' }, h('div', { class: 'np-texts' }, els.title, els.artist), els.like),
      els.live,
      els.timeline,
      els.full30,
      h('div', { class: 'np-controls' }, els.shuffle, els.prev, els.back, els.play, els.fwd, els.next, els.repeat),
      h('div', { class: 'np-tools' }, els.timer, els.speed, els.air, els.queueBtn),
    ),
  );
  enableSwipeDown(els.full);
  document.body.appendChild(els.full);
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
  clearTimeout(P.stallTimer);
  const src = safeUrl(it.src);
  if (!src) return onError();
  setStatus('loading');
  audio.src = src;
  audio.playbackRate = it.type === 'episode' ? Number(localStorage.getItem('fm:speed') || 1) : 1;
  draw();
  updateSession();
  if (autoplay) play();
}

function play() {
  const p = audio.play();
  if (p && p.catch) {
    p.catch((e) => {
      if (e && e.name === 'NotAllowedError') setStatus('paused');
    });
  }
}

export function toggle() {
  if (!cur()) return;
  if (audio.paused) {
    // A live radio paused for a while is stale: reconnect to the live edge.
    if (isLive() && P.pausedAt && Date.now() - P.pausedAt > 15000) return reconnect();
    play();
  } else audio.pause();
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
    audio.currentTime = 0;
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
  if (!isLive() && audio.currentTime > 4) {
    audio.currentTime = 0;
    return;
  }
  const p = pos();
  if (p > 0) {
    savePosition(true);
    P.index = at(p - 1);
    load(true);
  } else audio.currentTime = 0;
}

function seekBy(d) {
  if (!isFinite(audio.duration)) return;
  audio.currentTime = Math.max(0, Math.min(audio.duration - 1, audio.currentTime + d));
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

function onError() {
  const it = cur();
  if (!it || !audio.src) return;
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
  const saved = getPosition(it);
  if (saved && saved.pos > 30 && isFinite(audio.duration) && saved.pos < audio.duration - 20) {
    audio.currentTime = saved.pos;
    toast(t('toast.resumed', { time: fmtTime(saved.pos) }), {
      icon: 'history',
      duration: 4500,
      action: { label: t('a.fromStart'), fn: () => (audio.currentTime = 0) },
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
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && isFinite(audio.duration) && !isLive()) {
    try {
      navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate });
    } catch { /* ignore */ }
  }
}

function savePosition(flush) {
  const it = cur();
  if (!it || it.live || !isFinite(audio.duration)) return;
  P.lastSave = Date.now();
  setPosition(it, audio.currentTime, audio.duration);
  if (flush) flushPositions();
}

function fadeOut() {
  const start = audio.volume;
  let step = 0;
  const id = setInterval(() => {
    step++;
    audio.volume = Math.max(0, start * (1 - step / 20));
    if (step >= 20) {
      clearInterval(id);
      audio.pause();
      audio.volume = start;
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
  setKids(els.art, cover(it, 'xl'));
  els.bg.replaceChildren();
  if (safeUrl(it.art)) {
    const img = h('img', { alt: '', src: safeUrl(it.art), referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.remove());
    els.bg.appendChild(img);
  }
  const colours = tint(it.title + it.artist);
  for (const k in colours) els.full.style.setProperty(k, colours[k]);
  tone(els.full, it.art, colours['--h']);
  els.full30.hidden = !it.preview;
  els.mini.classList.toggle('is-preview', !!it.preview);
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
  els.speed.textContent = (audio.playbackRate || 1) + '×';
  els.prev.hidden = it.type === 'episode' && P.queue.length < 2;
  els.next.hidden = it.type === 'episode' && P.queue.length < 2;
  drawLike();
  drawModes();
  drawSleep();
  drawTime();
  drawUpNext();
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
  const d = audio.duration;
  const c = audio.currentTime || 0;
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
      setTimeout(() => !P.overlay && (els.full.hidden = true), 380);
    },
  });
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
      checked: audio.playbackRate === s,
      onSelect: () => {
        audio.playbackRate = s;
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
  set('pause', () => audio.pause());
  set('previoustrack', () => prev());
  set('nexttrack', () => next());
  const seekable = !it.live;
  set('seekbackward', seekable ? (d) => seekBy(-((d && d.seekOffset) || 15)) : null);
  set('seekforward', seekable ? (d) => seekBy((d && d.seekOffset) || 30) : null);
  set('seekto', seekable ? (d) => d && isFinite(d.seekTime) && (audio.currentTime = d.seekTime) : null);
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
