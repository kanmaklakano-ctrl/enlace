// Film and series sheets, and the long-press menu of any item.

import { h, append, tint, fmtTime, copyText, isSafari, setKids } from './util.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { state, bus, getSource } from './state.js';
import { clientFor, catName, isFav, toggleFav, getProgress, setProgress, progressKey, watched, removeCustomChannel } from './catalog.js';
import { art, favButton, openSheet, openActions, toast, spinner, chip, progressBar, confirmDialog } from './ui.js';
import { openPlayer, episodeTitle, cleanEpisodeName } from './player.js';
import { directUrl, externalLink, extOf, EXTERNAL_PLAYERS } from './streams.js';
import { openChannelForm } from './sources-ui.js';

const infoCache = new Map();
const NOT_IN_SAFARI = /^(mkv|avi|wmv|flv|divx|mpg|mpeg|3gp|ogv|webm)$/;

const extPlayer = () => EXTERNAL_PLAYERS.find((p) => p.id === state.settings.extPlayer) || EXTERNAL_PLAYERS[0];

function sendToExternal(item, ep) {
  const url = directUrl(item, ep);
  const link = url && externalLink(extPlayer().id, url);
  if (link) window.location.href = link;
}

async function copyItemLink(item, ep) {
  const url = directUrl(item, ep);
  toast(t(url && (await copyText(url)) ? 'toast.copied' : 'toast.copyFailed'), { icon: 'copy' });
}

/** Long-press menu for a channel, film or series. */
export function itemMenu(item) {
  const fav = isFav(item.key);
  const url = item.kind === 'series' ? '' : directUrl(item);
  const own = item.sid === 'custom';
  openActions({
    title: item.name,
    subtitle: catName(item),
    actions: [
      {
        label: t(item.kind === 'live' ? 'a.watch' : 'a.details'),
        icon: item.kind === 'live' ? 'play' : 'info',
        onSelect: () => (item.kind === 'live' ? openPlayer(item, { list: [item] }) : item.kind === 'vod' ? openMovie(item) : openSeries(item)),
      },
      { label: t(fav ? 'a.unfav' : 'a.fav'), icon: fav ? 'starFill' : 'star', now: true, onSelect: () => toggleFav(item) },
      url ? { label: t('err.btn.openIn', { name: extPlayer().name }), icon: 'external', now: true, onSelect: () => sendToExternal(item) } : null,
      url ? { label: t('a.copyLink'), icon: 'copy', now: true, onSelect: () => copyItemLink(item) } : null,
      own ? { label: t('a.edit'), icon: 'edit', onSelect: () => openChannelForm(item) } : null,
      own
        ? {
            label: t('a.delete'),
            icon: 'trash',
            danger: true,
            onSelect: async () => {
              if (await confirmDialog({ title: t('own.delete.title'), message: item.name, confirm: t('a.delete'), danger: true })) {
                await removeCustomChannel(item.id);
                toast(t('toast.deleted'), { icon: 'trash' });
              }
            },
          }
        : null,
    ],
  });
}

function detailHero(item, metaEl) {
  return h(
    'div',
    { class: 'detail-hero', style: tint(item.name) },
    h('div', { class: 'detail-bg' }, art(item, { poster: true, cls: 'detail-backdrop' })),
    h('div', { class: 'detail-head' }, art(item, { poster: true, cls: 'detail-poster' }), h('div', { class: 'detail-titles' }, h('h2', { text: item.name }), metaEl)),
  );
}

function metaLine(parts) {
  const nodes = [];
  for (const p of parts) {
    if (!p) continue;
    if (nodes.length) nodes.push(h('i', { class: 'dot' }));
    nodes.push(p);
  }
  return nodes;
}

function credits(meta) {
  const rows = [
    [t('detail.genre'), meta.genre],
    [t('detail.cast'), meta.cast],
    [t('detail.director'), meta.director],
  ].filter((r) => r[1]);
  return rows.map(([k, v]) => h('p', { class: 'detail-credit' }, h('span', { text: k }), ' ', v));
}

/* -------------------------------------------------------------------- film */

export function openMovie(item) {
  const src = getSource(item.sid);
  const pk = progressKey(item);
  const metaEl = h('div', { class: 'detail-meta' });
  const plotEl = h('div', { class: 'detail-plot' });
  let meta = infoCache.get(item.key) || null;

  const drawMeta = () => {
    const ext = (item.ext || extOf(item.url || '') || '').toUpperCase();
    const year = (meta && meta.year) || item.year || '';
    const rating = (meta && meta.rating) || item.rating || 0;
    const dur = meta && meta.duration ? Math.round(meta.duration / 60) : 0;
    setKids(metaEl, 
      ...metaLine([
        year ? h('span', { text: String(year) }) : null,
        rating ? h('span', { class: 'rating' }, icon('starFill'), String(rating)) : null,
        dur ? h('span', { text: t('detail.minutes', { n: dur }) }) : null,
        ext && ext.length <= 4 ? h('span', { class: 'tag', text: ext }) : null,
      ]),
    );
    setKids(plotEl, meta && meta.plot ? h('p', { text: meta.plot }) : null, ...(meta ? credits(meta) : []));
  };

  const ext = item.ext || extOf(item.url || '');
  const needsOtherApp = isSafari && NOT_IN_SAFARI.test(ext);
  const play = () => openPlayer(item, { meta });

  const cta = h('div', { class: 'detail-cta' });
  const drawCta = () => {
    const prog = getProgress(pk);
    const frac = watched(pk);
    const resume = !!prog && frac > 0.01 && frac < 0.95;
    cta.replaceChildren();
    if (needsOtherApp) {
      append(cta, [
        h('button', { class: 'btn primary lg block', type: 'button', onclick: () => sendToExternal(item) }, icon('external'), t('err.btn.openIn', { name: extPlayer().name })),
        h('p', { class: 'detail-note', text: t('detail.format', { ext: ext.toUpperCase(), name: extPlayer().name }) }),
        h('button', { class: 'btn soft block', type: 'button', onclick: play }, icon('play'), t('detail.tryHere')),
      ]);
      return;
    }
    append(cta, [
      h('button', { class: 'btn primary lg block', type: 'button', onclick: play }, icon('play'), resume ? t('detail.resume', { time: fmtTime(prog.pos) }) : t('detail.play')),
      resume ? h('div', { class: 'detail-progress' }, progressBar(frac)) : null,
      resume
        ? h('button', {
            class: 'btn soft block',
            type: 'button',
            onclick: () => {
              setProgress(pk, 0, prog.dur);
              play();
            },
          }, icon('refresh'), t('player.restart'))
        : null,
    ]);
  };
  drawCta();

  const tools = h(
    'div',
    { class: 'detail-tools' },
    favButton(item, 'soft labelled'),
    h('button', { class: 'icon-btn soft', type: 'button', 'aria-label': t('a.more'), onclick: () => itemMenu(item) }, icon('more')),
  );

  // The button follows playback: "Lire" becomes "Reprendre à …" once part of the film is watched.
  const off = bus.on('progress', drawCta);
  openSheet({ cls: 'is-detail', onClose: off, body: [detailHero(item, metaEl), h('div', { class: 'detail-body' }, cta, tools, plotEl)] });
  drawMeta();

  if (!meta && src && src.type === 'xtream' && !item.url) {
    setKids(plotEl, spinner('sm'));
    clientFor(src)
      .vodInfo(item.id, { timeout: 15000 })
      .then((info) => {
        meta = info;
        infoCache.set(item.key, info);
        if (infoCache.size > 120) infoCache.delete(infoCache.keys().next().value);
      })
      .catch(() => {})
      .then(drawMeta);
  }
}

/* ------------------------------------------------------------------ series */

export function openSeries(item) {
  const src = getSource(item.sid);
  const metaEl = h('div', { class: 'detail-meta' });
  const plotEl = h('div', { class: 'detail-plot' });
  const cta = h('div', { class: 'detail-cta' });
  const seasonsEl = h('div', { class: 'chips inline' });
  const epsEl = h('div', { class: 'eps' });
  let info = infoCache.get(item.key) || null;
  let eps = item.eps || (info && info.eps) || null;
  let season = null;
  let failed = false;
  let last = null;

  const play = (ep) => openPlayer(item, { ep, eps, meta: info ? { plot: info.plot, genre: info.genre, year: info.year } : null });

  const draw = () => {
    last = state.recents.find((r) => r.key === item.key && r.ep) || null;
    const year = (info && info.year) || item.year || '';
    const rating = (info && info.rating) || item.rating || 0;
    const seasons = eps ? Array.from(new Set(eps.map((e) => e.s))).sort((a, b) => a - b) : [];
    setKids(metaEl, 
      ...metaLine([
        year ? h('span', { text: String(year) }) : null,
        rating ? h('span', { class: 'rating' }, icon('starFill'), String(rating)) : null,
        seasons.length ? h('span', { text: t('series.seasons', { n: seasons.length }) }) : null,
        eps ? h('span', { text: t('series.episodesN', { n: eps.length }) }) : null,
      ]),
    );
    setKids(plotEl, info && info.plot ? h('p', { text: info.plot }) : null, ...(info ? credits(info) : []));

    if (!eps) {
      cta.replaceChildren();
      seasonsEl.replaceChildren();
      setKids(epsEl, failed ? h('p', { class: 'detail-note', text: t('series.failed') }) : spinner());
      return;
    }
    if (!eps.length) {
      setKids(epsEl, h('p', { class: 'detail-note', text: t('series.none') }));
      return;
    }
    if (season == null) season = last && seasons.includes(last.ep.s) ? last.ep.s : seasons[0];

    const resumeEp = last ? eps.find((e) => e.id === last.ep.id) : null;
    const startEp = resumeEp || eps[0];
    setKids(cta, 
      h(
        'button',
        { class: 'btn primary lg block', type: 'button', onclick: () => play(startEp) },
        icon('play'),
        t(resumeEp ? 'series.resume' : 'series.start', { code: episodeTitle(startEp) }),
      ),
    );
    setKids(seasonsEl, 
      ...(seasons.length > 1
        ? seasons.map((s) =>
            chip(t('series.season', { n: s }), {
              active: s === season,
              onClick: () => {
                season = s;
                draw();
              },
            }),
          )
        : []),
    );
    setKids(epsEl, 
      ...eps
        .filter((e) => e.s === season)
        .map((ep) => {
          const name = cleanEpisodeName(ep, item.name);
          const frac = watched(progressKey(item, ep));
          return h(
            'button',
            { class: 'ep' + (resumeEp && resumeEp.id === ep.id ? ' current' : ''), type: 'button', onclick: () => play(ep) },
            h('span', { class: 'ep-num', text: String(ep.e) }),
            h(
              'span',
              { class: 'ep-main' },
              h('span', { class: 'ep-name', text: name || t('series.episodeN', { n: ep.e }) }),
              ep.duration || ep.plot
                ? h('span', { class: 'ep-sub', text: [ep.duration ? t('detail.minutes', { n: Math.max(1, Math.round(ep.duration / 60)) }) : '', ep.plot].filter(Boolean).join(' · ') })
                : null,
              progressBar(frac),
            ),
            frac >= 0.95 ? icon('check', 'ep-done') : icon('play', 'ep-play'),
          );
        }),
    );
  };

  const tools = h(
    'div',
    { class: 'detail-tools' },
    favButton(item, 'soft labelled'),
    h('button', { class: 'icon-btn soft', type: 'button', 'aria-label': t('a.more'), onclick: () => itemMenu(item) }, icon('more')),
  );
  const off = [bus.on('progress', () => draw()), bus.on('recents', () => draw())];
  openSheet({
    cls: 'is-detail',
    onClose: () => off.forEach((fn) => fn()),
    body: [detailHero(item, metaEl), h('div', { class: 'detail-body' }, cta, tools, plotEl, h('h3', { class: 'detail-section', text: t('series.episodes') }), seasonsEl, epsEl)],
  });
  draw();

  if (!eps && src && src.type === 'xtream') {
    clientFor(src)
      .seriesInfo(item.id, { timeout: 20000 })
      .then((res) => {
        info = res;
        eps = res.eps;
        infoCache.set(item.key, res);
        if (infoCache.size > 120) infoCache.delete(infoCache.keys().next().value);
      })
      .catch(() => {
        failed = true;
      })
      .then(draw);
  } else if (!eps) {
    eps = [];
    draw();
  }
}
