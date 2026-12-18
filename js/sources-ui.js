// Adding and managing sources, settings, and the installation guide.

import { h, isIOS, isStandalone, fmtBytes, copyText, setKids } from './util.js';
import { icon, logoMark } from './icons.js';
import { t, getLang, LANGS } from './i18n.js';
import { state, bus, saveSettings, getSource, saveProgressNow, APP_VERSION, APP_NAME } from './state.js';
import { kv, content as db } from './store.js';
import { addXtream, addM3uUrl, addM3uText, addDemo, addFreeChannels, saveCustomChannel, refreshSource, removeSource, updateSource, sourceLabel, canRefresh, resetClients, clearRecents } from './catalog.js';
import { parseXtreamUrl, normalizeServer, Xtream } from './xtream.js';
import { pageIsHttps } from './net.js';
import { openSheet, confirmDialog, toast, group, toggle, field, spinner, dismissAll } from './ui.js';
import { EXTERNAL_PLAYERS } from './streams.js';
import { PACKS } from './free.js';

const TYPE_ICON = { xtream: 'key', m3u: 'link', file: 'file', custom: 'tv', demo: 'sparkle' };
const TYPE_TINT = { xtream: 'a', m3u: 'b', file: 'c', custom: 'd', demo: 'e' };

/* ------------------------------------------------------------------ helpers */

function countsText(c) {
  if (!c) return '';
  const parts = [];
  if (c.live) parts.push(t('count.live', { n: c.live }));
  if (c.vod) parts.push(t('count.vod', { n: c.vod }));
  if (c.series) parts.push(t('count.series', { n: c.series }));
  return parts.join(' · ') || t('src.emptyContent');
}

function ago(ts) {
  if (!ts) return '';
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  try {
    const rtf = new Intl.RelativeTimeFormat(getLang(), { numeric: 'auto' });
    if (s < 60) return t('time.now');
    if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
    if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    return rtf.format(-Math.round(s / 86400), 'day');
  } catch {
    return new Date(ts).toLocaleDateString();
  }
}

function dateText(ts) {
  try {
    return new Date(ts).toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return new Date(ts).toLocaleDateString();
  }
}

function readFileText(file) {
  if (file.text) return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

async function announce(res) {
  await dismissAll();
  if (res.single) toast(t('src.added.channel'), { icon: 'check', action: { label: t('a.watch'), fn: () => bus.emit('play', res.item) } });
  else toast(t('src.added', { what: countsText(res.counts) }), { icon: 'check', duration: 4200 });
  bus.emit('nav', { tab: 'home' });
}

/** Plain-language explanation of a failure, with ways out. */
function explain(e, ctx = {}) {
  const kind = (e && e.kind) || 'unknown';
  const out = { title: t('e.generic.title'), text: t('e.generic.text'), tips: false };
  switch (kind) {
    case 'input':
      out.title = t('e.input.title');
      out.text = t(ctx.type === 'xtream' ? 'e.input.xtream' : ctx.type === 'channel' ? 'e.input.channel' : 'e.input.url');
      break;
    case 'auth':
      if (e.status === 'invalid') {
        out.title = t('e.auth.title');
        out.text = t('e.auth.text');
      } else {
        out.title = t('e.account.title', { status: e.status || '' });
        out.text = t(/expired/i.test(e.status || '') ? 'e.account.expired' : 'e.account.text');
      }
      break;
    case 'insecure':
      out.title = t('e.insecure.title');
      out.text = t('e.insecure.text');
      out.tips = true;
      break;
    case 'blocked':
      out.title = t('e.blocked.title');
      out.text = t('e.blocked.text');
      out.tips = true;
      break;
    case 'timeout':
      out.title = t('e.timeout.title');
      out.text = t('e.timeout.text');
      break;
    case 'offline':
      out.title = t('err.offline.title');
      out.text = t('err.offline.text');
      break;
    case 'http':
      if (ctx.type === 'xtream' && e.status === 404) {
        // The address answers, but there is no Xtream API behind it.
        out.title = t('e.parse.xtream.title');
        out.text = t('e.parse.xtream');
        break;
      }
      out.title = t('e.http.title', { status: e.status || '' });
      out.text = t(e.status === 404 ? 'e.http.404' : e.status === 401 || e.status === 403 ? 'e.http.403' : 'e.http.text');
      break;
    case 'parse':
      out.title = t(ctx.type === 'xtream' ? 'e.parse.xtream.title' : 'e.parse.title');
      out.text = t(ctx.type === 'xtream' ? 'e.parse.xtream' : 'e.parse.text');
      break;
    case 'empty':
      out.title = t('e.empty.title');
      out.text = t('e.empty.text');
      break;
    default:
  }
  return out;
}

function errorBox(e, ctx) {
  const ex = explain(e, ctx);
  const tips = [];
  if (ex.tips && ctx.downloadUrl) {
    tips.push(
      h('p', { class: 'errbox-sub', text: t('e.tips.lead') }),
      h(
        'ol',
        { class: 'errbox-steps' },
        /^http:\/\//i.test(ctx.downloadUrl) ? h('li', null, t('e.tips.https')) : null,
        h(
          'li',
          null,
          t('e.tips.manual'),
          h(
            'div',
            { class: 'errbox-actions' },
            h('a', { class: 'btn soft sm', href: ctx.downloadUrl, target: '_blank', rel: 'noopener' }, icon('download'), t('e.tips.download')),
            h('button', {
              class: 'btn soft sm',
              type: 'button',
              onclick: async () => toast(t((await copyText(ctx.downloadUrl)) ? 'toast.copied' : 'toast.copyFailed'), { icon: 'copy' }),
            }, icon('copy'), t('a.copyLink')),
            h('button', { class: 'btn soft sm', type: 'button', onclick: ctx.onImport }, icon('file'), t('e.tips.import')),
          ),
        ),
      ),
    );
  }
  return h('div', { class: 'errbox', role: 'alert' }, h('div', { class: 'errbox-head' }, icon('alert'), h('strong', { text: ex.title })), h('p', { text: ex.text }), tips);
}

/**
 * Shared behaviour of the "add" forms: busy state with live status, cancel,
 * inline error. `run(signal, setStatus)` does the work and returns the result.
 */
function formShell({ fields, submitLabel, run, ctx, note }) {
  const status = h('span', { class: 'form-status' });
  const submit = h('button', { class: 'btn primary lg block', type: 'submit' }, h('span', { class: 'btn-label', text: submitLabel }));
  const cancel = h('button', { class: 'btn ghost block', type: 'button', hidden: true, text: t('a.cancel') });
  const errSlot = h('div', { class: 'form-error' });
  const fileInput = h('input', { type: 'file', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true' });
  fileInput.addEventListener('change', () => importFile(fileInput.files && fileInput.files[0]));
  let ctrl = null;

  const setBusy = (busy) => {
    submit.disabled = busy;
    submit.classList.toggle('busy', busy);
    cancel.hidden = !busy;
    if (busy) setKids(submit, spinner('sm'), status);
    else setKids(submit, h('span', { class: 'btn-label', text: submitLabel }));
    form.querySelectorAll('input.input').forEach((i) => (i.readOnly = busy));
  };
  const form = h(
    'form',
    {
      class: 'form',
      novalidate: true,
      onsubmit: async (ev) => {
        ev.preventDefault();
        if (ctrl) return;
        errSlot.replaceChildren();
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        ctrl = new AbortController();
        status.textContent = t('p.connecting');
        setBusy(true);
        try {
          const res = await run(ctrl.signal, (text) => (status.textContent = text));
          ctrl = null;
          // The user closed the form meanwhile: do not pull them back.
          if (form._closed) return;
          await announce(res);
        } catch (e) {
          ctrl = null;
          setBusy(false);
          if (e && e.kind === 'aborted') return;
          const extra = typeof ctx === 'function' ? ctx() : ctx || {};
          setKids(errSlot, errorBox(e, { ...extra, onImport: () => fileInput.click() }));
          errSlot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      },
    },
    fields,
    note ? h('p', { class: 'form-note', text: note }) : null,
    errSlot,
    submit,
    cancel,
    fileInput,
  );
  cancel.addEventListener('click', () => ctrl && ctrl.abort());
  /** Called when the sheet is closed: stop the request in flight. */
  form._dispose = () => {
    form._closed = true;
    if (ctrl) ctrl.abort();
  };
  return form;
}

const progressText = (setStatus) => (stage, data) => {
  const map = {
    connected: t('p.connected'),
    live: t('p.live'),
    vod: t('p.vod'),
    series: t('p.series'),
    download: t('p.download'),
    parsing: t('p.parsing'),
    saving: t('p.saving'),
  };
  if (stage === 'bytes') setStatus(t('p.bytes', { size: fmtBytes(data) }));
  else if (map[stage]) setStatus(map[stage]);
};

/* -------------------------------------------------------------- add source */

export function openAddSource() {
  const fileInput = h('input', { type: 'file', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true' });
  fileInput.addEventListener('change', () => importFile(fileInput.files && fileInput.files[0]));
  const option = (ic, tint, title, text, fn) =>
    h(
      'button',
      { class: 'opt', type: 'button', onclick: fn },
      h('span', { class: 'opt-icon tint-' + tint }, icon(ic)),
      h('span', { class: 'opt-main' }, h('strong', { text: title }), h('span', { text })),
      icon('chevronRight', 'opt-chevron flip-rtl'),
    );
  openSheet({
    title: t('src.add'),
    body: [
      h(
        'div',
        { class: 'opts' },
        PACKS.every((p) => getSource(p.id)) ? null : option('globe', 'e', t('src.free'), t('src.free.desc'), () => runFree()),
        option('key', 'a', t('src.xtream'), t('src.xtream.desc'), () => openXtreamForm()),
        option('link', 'b', t('src.m3u'), t('src.m3u.desc'), () => openM3uForm()),
        option('file', 'c', t('src.file'), t('src.file.desc'), () => fileInput.click()),
        option('tv', 'd', t('src.channel'), t('src.channel.desc'), () => openChannelForm()),
        getSource('demo') ? null : option('sparkle', 'e', t('src.demo'), t('src.demo.desc'), () => runDemo()),
      ),
      fileInput,
      h('p', { class: 'legal', text: t('legal.short') }),
    ],
  });
}

/** One tap: add the free channel list, with progress and a clear outcome. */
export async function runFree({ silent = false, only } = {}) {
  if (!silent) toast(t('free.adding'), { duration: 60000 });
  try {
    const res = await addFreeChannels({ only: only || PACKS.filter((p) => !getSource(p.id)).map((p) => p.id) });
    if (silent) {
      toast(t('src.added', { what: countsText(res.counts) }), { icon: 'check', duration: 4200 });
      return res;
    }
    await announce(res);
    return res;
  } catch (e) {
    if (silent && PACKS.some((p) => getSource(p.id))) return null;
    toast(t('free.failed'), { icon: 'alert', duration: 6000 });
    return null;
  }
}

export async function runDemo() {
  const res = await addDemo();
  await announce(res);
}

async function importFile(file) {
  if (!file) return;
  if (file.size > 200 * 1024 * 1024) return toast(t('e.file.big'), { icon: 'alert', duration: 5000 });
  toast(t('p.reading'), { duration: 60000 });
  try {
    const text = await readFileText(file);
    const res = await addM3uText({ text, fileName: file.name });
    await announce(res);
  } catch (e) {
    const ex = explain(e, { type: 'file' });
    toast(ex.title + ' — ' + ex.text, { icon: 'alert', duration: 7000 });
  }
}

function passwordField(value) {
  const eye = h('button', { class: 'field-eye', type: 'button', 'aria-label': t('f.showPassword') }, icon('eye'));
  const f = field({ label: t('f.password'), id: 'f-pass', type: 'password', value, placeholder: '••••••••', trailing: eye, ltr: true });
  eye.addEventListener('click', () => {
    const show = f.input.type === 'password';
    f.input.type = show ? 'text' : 'password';
    setKids(eye, icon(show ? 'eyeOff' : 'eye'));
  });
  return f;
}

export function openXtreamForm(prefill = {}) {
  const name = field({ label: t('f.name'), id: 'f-name', value: prefill.name || '', placeholder: t('f.name.ph'), hint: t('f.optional') });
  const server = field({ label: t('f.server'), id: 'f-server', value: prefill.server || '', placeholder: 'http://exemple.com:8080', inputmode: 'url', ltr: true });
  const user = field({ label: t('f.username'), id: 'f-user', value: prefill.username || '', placeholder: t('f.username.ph'), ltr: true });
  const pass = passwordField(prefill.password || '');

  // Pasting a complete provider link fills the three fields at once.
  const absorb = () => {
    const x = parseXtreamUrl(server.input.value);
    if (!x) return;
    server.input.value = x.server;
    user.input.value = x.username;
    pass.input.value = x.password;
    toast(t('f.linkDetected'), { icon: 'check', duration: 2200 });
  };
  server.input.addEventListener('change', absorb);
  server.input.addEventListener('paste', () => setTimeout(absorb, 0));

  const creds = () => ({ name: name.input.value, server: server.input.value, username: user.input.value, password: pass.input.value });
  const form = formShell({
    fields: [name.wrap, server.wrap, user.wrap, pass.wrap],
    submitLabel: t('f.connect'),
    note: t('f.privacy'),
    ctx: () => {
      const c = creds();
      const base = normalizeServer(c.server);
      return {
        type: 'xtream',
        downloadUrl: base && c.username && c.password ? new Xtream({ base, username: c.username.trim(), password: c.password.trim() }).playlistUrl() : '',
      };
    },
    run: (signal, setStatus) => addXtream(creds(), { signal, onProgress: progressText(setStatus) }),
  });
  openSheet({ title: t('src.xtream'), body: form, onClose: form._dispose });
}

export function openM3uForm(prefill = {}) {
  const name = field({ label: t('f.name'), id: 'f-name', value: prefill.name || '', placeholder: t('f.name.ph'), hint: t('f.optional') });
  const url = field({ label: t('f.m3uUrl'), id: 'f-url', value: prefill.url || '', placeholder: 'https://exemple.com/playlist.m3u', inputmode: 'url', ltr: true });
  const form = formShell({
    fields: [name.wrap, url.wrap],
    submitLabel: t('f.addPlaylist'),
    note: t('f.privacy'),
    ctx: () => ({ type: 'm3u', downloadUrl: /^https?:\/\//i.test(url.input.value.trim()) ? url.input.value.trim() : '' }),
    run: (signal, setStatus) => addM3uUrl({ name: name.input.value, url: url.input.value }, { signal, onProgress: progressText(setStatus) }),
  });
  openSheet({ title: t('src.m3u'), body: form, onClose: form._dispose });
}

/** Add or edit one of the user's own channels. */
export function openChannelForm(item) {
  const editing = !!item;
  const name = field({ label: t('f.channelName'), id: 'f-name', value: editing ? item.name : '', placeholder: t('f.channelName.ph') });
  const url = field({ label: t('f.streamUrl'), id: 'f-url', value: editing ? item.url : '', placeholder: 'https://exemple.com/live/chaine.m3u8', inputmode: 'url', ltr: true });
  const logo = field({ label: t('f.logo'), id: 'f-logo', value: editing ? item.logo || '' : '', placeholder: 'https://exemple.com/logo.png', inputmode: 'url', hint: t('f.optional'), ltr: true });
  const grp = field({ label: t('f.group'), id: 'f-group', value: editing ? item.cid || '' : '', placeholder: t('f.group.ph'), hint: t('f.optional') });
  const form = formShell({
    fields: [name.wrap, url.wrap, logo.wrap, grp.wrap],
    submitLabel: t(editing ? 'a.save' : 'f.addChannel'),
    note: pageIsHttps() ? t('f.httpsTip') : '',
    ctx: { type: 'channel' },
    run: async () => {
      const saved = await saveCustomChannel({ id: editing ? item.id : undefined, name: name.input.value, url: url.input.value, logo: logo.input.value, group: grp.input.value });
      return { single: true, item: saved, counts: { live: 1 } };
    },
  });
  openSheet({ title: t(editing ? 'own.edit' : 'src.channel'), body: form, onClose: form._dispose });
}

/* ----------------------------------------------------------------- settings */

function select(value, options, onChange, label) {
  const el = h(
    'select',
    { class: 'select', 'aria-label': label },
    options.map(([v, text]) => h('option', { value: v, selected: v === value, text })),
  );
  el.addEventListener('change', () => onChange(el.value));
  return h('span', { class: 'select-wrap' }, el, icon('chevronDown'));
}

export function openSettings() {
  const body = h('div', { class: 'settings' });
  const draw = () => {
    const s = state.settings;
    setKids(body, 
      group(
        t('settings.sources'),
        [
          ...state.sources.map((src) => ({
            icon: src.free ? 'globe' : TYPE_ICON[src.type] || 'tv',
            tint: src.free ? 'e' : TYPE_TINT[src.type],
            label: sourceLabel(src),
            hint: (src.enabled === false ? t('src.disabled') + ' · ' : '') + countsText(src.counts),
            onClick: () => openSourceDetail(src.id),
          })),
          { icon: 'plus', label: t('src.add'), onClick: () => openAddSource() },
        ],
        state.sources.length ? '' : t('settings.sources.empty'),
      ),
      group(t('settings.playback'), [
        {
          icon: 'external',
          label: t('settings.extPlayer'),
          control: select(s.extPlayer, EXTERNAL_PLAYERS.map((p) => [p.id, p.name]), (v) => saveSettings({ extPlayer: v }), t('settings.extPlayer')),
        },
        {
          icon: 'signal',
          label: t('settings.liveFormat'),
          control: select(s.liveFormat, [['auto', t('settings.format.auto')], ['hls', 'HLS (.m3u8)'], ['ts', 'MPEG-TS (.ts)']], (v) => saveSettings({ liveFormat: v }), t('settings.liveFormat')),
        },
        { icon: 'history', label: t('settings.resume'), control: toggle(s.resume, (v) => saveSettings({ resume: v }), t('settings.resume')) },
        { icon: 'next', label: t('settings.autoNext'), control: toggle(s.autoNext, (v) => saveSettings({ autoNext: v }), t('settings.autoNext')) },
      ], t('settings.playback.note')),
      group(t('settings.display'), [
        {
          icon: 'globe',
          label: t('settings.lang'),
          control: select(s.lang, [['auto', t('settings.lang.auto')], ...LANGS], (v) => {
            saveSettings({ lang: v });
            location.reload();
          }, t('settings.lang')),
        },
        {
          icon: 'list',
          label: t('settings.liveView'),
          control: select(s.liveView, [['list', t('settings.view.list')], ['grid', t('settings.view.grid')]], (v) => {
            saveSettings({ liveView: v });
            bus.emit('catalog');
          }, t('settings.liveView')),
        },
      ]),
      group(t('settings.data'), [
        { icon: 'refresh', label: t('settings.autoRefresh'), control: toggle(s.autoRefresh, (v) => saveSettings({ autoRefresh: v }), t('settings.autoRefresh')) },
        { icon: 'link', label: t('settings.proxy'), value: s.proxy ? t('settings.on') : t('settings.off'), onClick: () => openProxySheet() },
        {
          icon: 'clock',
          label: t('settings.clearHistory'),
          onClick: async () => {
            if (!(await confirmDialog({ title: t('settings.clearHistory'), message: t('settings.clearHistory.text'), confirm: t('a.clear'), danger: true }))) return;
            state.progress = {};
            saveProgressNow();
            clearRecents();
            toast(t('toast.cleared'), { icon: 'check' });
          },
        },
        {
          icon: 'trash',
          label: t('settings.reset'),
          danger: true,
          onClick: async () => {
            if (!(await confirmDialog({ title: t('settings.reset'), message: t('settings.reset.text'), confirm: t('settings.reset.confirm'), danger: true }))) return;
            kv.clearAll();
            await db.clearAll();
            location.reload();
          },
        },
      ]),
      group(
        t('settings.about'),
        [
          isStandalone() ? null : { icon: 'phone', label: t('install.title'), onClick: () => openInstallGuide() },
          { icon: 'info', label: t('settings.version'), value: APP_VERSION },
        ],
        t('legal.long'),
      ),
    );
  };
  draw();
  const off = [bus.on('sources', draw), bus.on('settings', draw)];
  openSheet({ title: t('settings.title'), page: true, body, onClose: () => off.forEach((fn) => fn()) });
}

function openProxySheet() {
  const url = field({ label: t('proxy.url'), id: 'f-proxy', value: state.settings.proxy, placeholder: 'https://mon-relais.workers.dev/?url=', inputmode: 'url', ltr: true });
  const video = toggle(state.settings.proxyStreams, () => {}, t('proxy.video'));
  let sheet;
  const save = h('button', {
    class: 'btn primary lg block',
    type: 'button',
    text: t('a.save'),
    onclick: async () => {
      const v = url.input.value.trim();
      if (v && !/^https:\/\/\S+$/i.test(v)) return toast(t('proxy.invalid'), { icon: 'alert' });
      saveSettings({ proxy: v, proxyStreams: !!v && video.checked });
      resetClients();
      await sheet.close();
      toast(t('toast.saved'), { icon: 'check' });
    },
  });
  sheet = openSheet({
    title: t('settings.proxy'),
    body: h(
      'div',
      { class: 'form' },
      h('p', { class: 'form-lead', text: t('proxy.lead') }),
      url.wrap,
      h('label', { class: 'check-row' }, h('span', { text: t('proxy.video') }), video),
      h('p', { class: 'form-note', text: t('proxy.note') }),
      save,
    ),
  });
}

function openSourceDetail(id) {
  const body = h('div', { class: 'settings' });
  let sheet;
  let busy = false;
  const statusEl = h('div', { class: 'src-status' });

  const draw = () => {
    const src = getSource(id);
    if (!src) return;
    const info = src.info || {};
    let host = '';
    try {
      host = new URL(src.server || src.url || '').host;
    } catch { /* no address */ }
    const refresh = async () => {
      if (busy) return;
      busy = true;
      setKids(statusEl, spinner('sm'), h('span', { text: t('p.connecting') }));
      const label = statusEl.lastChild;
      try {
        const res = await refreshSource(id, { onProgress: progressText((text) => (label.textContent = text)) });
        setKids(statusEl, icon('check'), h('span', { text: t('src.refreshed', { what: countsText(res.counts) }) }));
      } catch (e) {
        const ex = explain(e, { type: src.type });
        setKids(statusEl, icon('alert'), h('span', { text: ex.title + ' — ' + ex.text }));
      }
      busy = false;
      draw();
    };
    setKids(body, 
      group(null, [
        { icon: src.free ? 'globe' : TYPE_ICON[src.type], tint: src.free ? 'e' : TYPE_TINT[src.type], label: sourceLabel(src), hint: t('src.type.' + (src.free ? 'free' : src.type)) },
        host ? { label: t('src.address'), value: host } : null,
        src.username ? { label: t('f.username'), value: src.username } : null,
        { label: t('src.content'), value: countsText(src.counts) },
        src.updatedAt ? { label: t('src.updated'), value: ago(src.updatedAt) } : null,
        info.exp ? { label: t('src.expires'), value: dateText(info.exp) } : null,
        info.maxCon ? { label: t('src.connections'), value: String(info.maxCon) } : null,
        src.proxied ? { label: t('settings.proxy'), value: t('settings.on') } : null,
      ]),
      statusEl,
      group(null, [
        canRefresh(src) ? { icon: 'refresh', label: t('src.refresh'), onClick: refresh } : null,
        { icon: 'edit', label: t('src.rename'), onClick: () => openRename(src) },
        {
          icon: 'eye',
          label: t('src.enabled'),
          control: toggle(src.enabled !== false, (v) => updateSource(id, { enabled: v }), t('src.enabled')),
        },
        {
          icon: 'trash',
          label: t('src.delete'),
          danger: true,
          onClick: async () => {
            if (!(await confirmDialog({ title: t('src.delete.title'), message: t('src.delete.text', { name: sourceLabel(src) }), confirm: t('a.delete'), danger: true }))) return;
            await sheet.close();
            await removeSource(id);
            toast(t('toast.deleted'), { icon: 'trash' });
          },
        },
      ]),
    );
  };
  draw();
  const off = bus.on('sources', () => !busy && draw());
  sheet = openSheet({ title: sourceLabel(getSource(id)), body, onClose: off });
}

function openRename(src) {
  const name = field({ label: t('f.name'), id: 'f-rename', value: src.name || '', placeholder: sourceLabel(src) });
  let sheet;
  const form = h(
    'form',
    {
      class: 'form',
      novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        updateSource(src.id, { name: name.input.value.trim() });
        await sheet.close();
      },
    },
    name.wrap,
    h('button', { class: 'btn primary lg block', type: 'submit', text: t('a.save') }),
  );
  sheet = openSheet({ title: t('src.rename'), body: form });
}

/* ------------------------------------------------------------ install guide */

export function openInstallGuide() {
  const step = (n, ic, title, text) =>
    h(
      'li',
      { class: 'step' },
      h('span', { class: 'step-num', text: String(n) }),
      h('span', { class: 'step-main' }, h('strong', null, title), h('span', { text })),
      h('span', { class: 'step-icon' }, icon(ic)),
    );
  const prompt = state.installPrompt;
  const body = [
    h('div', { class: 'install-hero' }, h('div', { class: 'app-icon' }, logoMark('', 'install')), h('h2', { text: t('install.lead', { name: APP_NAME }) }), h('p', { text: t('install.why') })),
    prompt
      ? h('button', {
          class: 'btn primary lg block',
          type: 'button',
          onclick: () => {
            prompt.prompt();
            state.installPrompt = null;
          },
        }, icon('download'), t('install.button'))
      : h(
          'ol',
          { class: 'steps' },
          step(1, 'share', t('install.s1'), t(isIOS ? 'install.s1.ios' : 'install.s1.other')),
          step(2, 'addSquare', t('install.s2'), t('install.s2.text')),
          step(3, 'check', t('install.s3'), t('install.s3.text', { name: APP_NAME })),
        ),
    h('p', { class: 'form-note', text: t('install.note') }),
  ];
  let sheet;
  body.push(h('button', { class: 'btn soft lg block', type: 'button', text: t('install.later'), onclick: () => sheet.close() }));
  sheet = openSheet({ title: t('install.title'), cls: 'is-install', body });
  kv.set('installSeen', Date.now());
}
