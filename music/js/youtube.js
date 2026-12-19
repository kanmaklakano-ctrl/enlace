// Full-length tracks through the official YouTube player, shown inside the
// app. YouTube's rules ask for a visible player of at least 200 × 200 px, so
// the video sits in place of the cover in the full-screen player and, when
// that is closed, in a small card above the mini player. The iframe is never
// moved in the page (that would reload it): only its position changes.
//
// The object below mimics the few parts of an <audio> element that the
// player uses (play, pause, currentTime, duration, events), so the player can
// drive either one the same way.

const API = 'https://www.youtube.com/iframe_api';
const ORIGIN = 'https://www.youtube.com';

let apiPromise = null;

function loadApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('yt-timeout')), 15000);
    const fail = (e) => {
      clearTimeout(timer);
      apiPromise = null;
      reject(e);
    };
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      if (typeof before === 'function') before();
      resolve(window.YT);
    };
    const s = document.createElement('script');
    s.src = API;
    s.async = true;
    s.onerror = () => fail(new Error('yt-api'));
    document.head.appendChild(s);
  });
  return apiPromise;
}

const S = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };

export class YouTubeMedia extends EventTarget {
  constructor() {
    super();
    this.player = null;
    this.ready = null;
    this.videoId = '';
    this.state = S.UNSTARTED;
    this.wanted = false; // the listener asked for sound
    this.vol = 1;
    this.rate = 1;
    this.tick = 0;
    this.metaSent = false;
    this.blockTimer = 0;
    this.mode = 'off'; // off | full | dock
    this.anchor = null;
    this.frame = 0;
    this.last = '';

    this.host = document.createElement('div');
    this.host.className = 'yt-host';
    this.host.hidden = true;
    this.slot = document.createElement('div');
    this.slot.className = 'yt-slot';
    this.host.appendChild(this.slot);
    document.body.appendChild(this.host);
  }

  /* ---------------------------------------------------------- media-like */

  get src() {
    return this.videoId;
  }
  get paused() {
    return !(this.state === S.PLAYING || this.state === S.BUFFERING);
  }
  get currentTime() {
    try {
      return this.player ? this.player.getCurrentTime() || 0 : 0;
    } catch {
      return 0;
    }
  }
  set currentTime(v) {
    try {
      if (this.player) this.player.seekTo(Math.max(0, v), true);
    } catch { /* not ready */ }
  }
  get duration() {
    try {
      const d = this.player ? this.player.getDuration() : 0;
      return d > 0 ? d : NaN;
    } catch {
      return NaN;
    }
  }
  get volume() {
    return this.vol;
  }
  set volume(v) {
    this.vol = Math.max(0, Math.min(1, v));
    try {
      if (this.player) this.player.setVolume(Math.round(this.vol * 100));
    } catch { /* not ready */ }
  }
  get playbackRate() {
    return this.rate;
  }
  set playbackRate(v) {
    this.rate = v || 1;
    try {
      if (this.player) this.player.setPlaybackRate(this.rate);
    } catch { /* not ready */ }
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  /** Start a video (from the beginning, or at `start` seconds). */
  async load(videoId, { start = 0, autoplay = true } = {}) {
    this.videoId = videoId;
    this.wanted = autoplay;
    this.metaSent = false;
    this.state = S.UNSTARTED;
    clearTimeout(this.blockTimer);
    try {
      await this.ensure(videoId, start, autoplay);
    } catch (e) {
      if (this.videoId === videoId) this.emit('error', { code: 'api', message: e && e.message });
      return;
    }
    if (this.videoId !== videoId) return;
    if (this.created === videoId) {
      // The first video was given when the player was made.
      this.created = '';
    } else {
      try {
        if (autoplay) this.player.loadVideoById({ videoId, startSeconds: start || 0 });
        else this.player.cueVideoById({ videoId, startSeconds: start || 0 });
      } catch (e) {
        this.emit('error', { code: 'api', message: e && e.message });
        return;
      }
    }
    if (autoplay) this.watchBlocked();
  }

  ensure(videoId, start, autoplay) {
    if (this.ready) return this.ready;
    this.ready = loadApi().then(
      (YT) =>
        new Promise((resolve, reject) => {
          const iframe = document.createElement('iframe');
          const params = new URLSearchParams({
            enablejsapi: '1',
            playsinline: '1',
            rel: '0',
            modestbranding: '1',
            iv_load_policy: '3',
            fs: '1',
            autoplay: autoplay ? '1' : '0',
            start: String(Math.floor(start || 0)),
            origin: location.origin,
            widget_referrer: location.href,
          });
          iframe.src = ORIGIN + '/embed/' + encodeURIComponent(videoId) + '?' + params;
          iframe.id = 'yt-frame';
          iframe.title = 'YouTube';
          iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
          iframe.allowFullscreen = true;
          // The page sends no referrer by default; YouTube needs one to play.
          iframe.referrerPolicy = 'strict-origin-when-cross-origin';
          iframe.setAttribute('frameborder', '0');
          this.slot.replaceChildren(iframe);
          this.created = videoId;
          const timer = setTimeout(() => reject(new Error('yt-player-timeout')), 20000);
          this.player = new YT.Player(iframe, {
            events: {
              onReady: () => {
                clearTimeout(timer);
                try {
                  this.player.setVolume(Math.round(this.vol * 100));
                  if (this.rate !== 1) this.player.setPlaybackRate(this.rate);
                } catch { /* ignore */ }
                resolve(this.player);
              },
              onStateChange: (e) => this.onState(e.data),
              onError: (e) => this.onError(e.data),
            },
          });
        }),
    );
    this.ready.catch(() => {
      this.ready = null;
      this.player = null;
    });
    return this.ready;
  }

  onState(s) {
    this.state = s;
    if (s === S.PLAYING) {
      clearTimeout(this.blockTimer);
      this.emit('unblocked');
      if (!this.metaSent && this.duration > 0) {
        this.metaSent = true;
        this.emit('durationchange');
        this.emit('loadedmetadata');
      }
      if (this.rate !== 1) {
        try {
          this.player.setPlaybackRate(this.rate);
        } catch { /* ignore */ }
      }
      this.emit('playing');
      this.startTick();
    } else if (s === S.BUFFERING) {
      this.emit('waiting');
    } else if (s === S.PAUSED) {
      this.stopTick();
      this.emit('pause');
    } else if (s === S.ENDED) {
      this.stopTick();
      this.emit('ended');
    } else if (s === S.CUED) {
      this.stopTick();
    }
  }

  onError(code) {
    clearTimeout(this.blockTimer);
    this.stopTick();
    // 2: bad id · 5: player error · 100: removed · 101/150: owner forbids
    // playing it outside YouTube · 153: the page sent no referrer.
    this.emit('error', { code });
  }

  /** iOS only lets sound start from a tap; tell the player if it did not. */
  watchBlocked() {
    clearTimeout(this.blockTimer);
    let checks = 0;
    const check = () => {
      if (!this.wanted || this.state === S.PLAYING || this.state === S.PAUSED || this.state === S.ENDED) return;
      // Still loading on a slow network: look again a little later.
      if (this.state === S.BUFFERING && ++checks < 4) {
        this.blockTimer = setTimeout(check, 2500);
        return;
      }
      this.emit('blocked');
    };
    this.blockTimer = setTimeout(check, 3500);
  }

  startTick() {
    if (this.tick) return;
    this.tick = setInterval(() => {
      if (!this.metaSent && this.duration > 0) {
        this.metaSent = true;
        this.emit('durationchange');
        this.emit('loadedmetadata');
      }
      this.emit('timeupdate');
    }, 500);
  }

  stopTick() {
    clearInterval(this.tick);
    this.tick = 0;
    this.emit('timeupdate');
  }

  play() {
    this.wanted = true;
    try {
      if (this.player) {
        this.player.playVideo();
        this.watchBlocked();
      }
    } catch { /* not ready */ }
    return Promise.resolve();
  }

  pause() {
    this.wanted = false;
    clearTimeout(this.blockTimer);
    try {
      if (this.player) this.player.pauseVideo();
    } catch { /* not ready */ }
  }

  /** Stop and forget the video (another kind of item is playing now). */
  stop() {
    this.wanted = false;
    this.videoId = '';
    clearTimeout(this.blockTimer);
    this.stopTick();
    try {
      if (this.player) this.player.stopVideo();
    } catch { /* not ready */ }
    this.place('off');
  }

  /* ------------------------------------------------------------- placing */

  /**
   * full: over `anchor` (the cover area of the full-screen player).
   * dock: the small card above the mini player. off: out of sight, stopped.
   */
  place(mode, anchor) {
    this.mode = mode;
    if (anchor) this.anchor = anchor;
    this.host.hidden = mode === 'off';
    this.host.classList.toggle('is-dock', mode === 'dock');
    this.host.classList.toggle('is-full', mode === 'full');
    cancelAnimationFrame(this.frame);
    this.last = '';
    if (mode === 'full') this.follow();
    else {
      this.host.style.removeProperty('transform');
      this.host.style.removeProperty('width');
      this.host.style.removeProperty('height');
    }
  }

  /** Keep the video over the cover while the player opens, scrolls or turns. */
  follow() {
    const step = () => {
      if (this.mode !== 'full' || !this.anchor) return;
      const r = this.anchor.getBoundingClientRect();
      const key = [r.left, r.top, r.width, r.height].map(Math.round).join(',');
      if (key !== this.last && r.width > 0) {
        this.last = key;
        // Never smaller than 200 × 200: grow around the centre, same shape.
        let w = r.width;
        let ht = r.height;
        if (ht < 200) {
          w = (w * 200) / ht;
          ht = 200;
        }
        w = Math.max(200, w);
        this.host.style.width = Math.round(w) + 'px';
        this.host.style.height = Math.round(ht) + 'px';
        this.host.style.transform = 'translate(' + Math.round(r.left + (r.width - w) / 2) + 'px,' + Math.round(r.top + (r.height - ht) / 2) + 'px)';
      }
      this.frame = requestAnimationFrame(step);
    };
    step();
  }

  setLayer(z) {
    this.host.style.zIndex = String(z);
  }
}

/** Address of a video on YouTube itself (to open it in the YouTube app). */
export const watchUrl = (id) => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
