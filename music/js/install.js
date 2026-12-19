// "Add to Home Screen" guide (iPhone) and install prompt (Android, desktop).

import { h } from './util.js';
import { icon, logoMark } from './icons.js';
import { t } from './i18n.js';
import { kv } from './store.js';
import { openSheet } from './ui.js';
import { isIOS } from './util.js';

let deferred = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
});

export function openInstallGuide() {
  const step = (n, ic, title, text) =>
    h('li', { class: 'step' }, h('span', { class: 'step-num', text: String(n) }), h('span', { class: 'step-main' }, h('strong', { text: title }), h('span', { text })), h('span', { class: 'step-icon' }, icon(ic)));
  let sheet;
  sheet = openSheet({
    title: t('install.title'),
    cls: 'is-install',
    body: [
      h('div', { class: 'install-hero' }, h('div', { class: 'app-icon' }, logoMark()), h('h2', { text: t('install.lead') }), h('p', { text: t('install.why') })),
      deferred
        ? h('button', { class: 'btn primary lg block', type: 'button', onclick: () => (deferred.prompt(), (deferred = null), sheet.close()) }, icon('plus'), t('install.button'))
        : h(
            'ol',
            { class: 'steps' },
            step(1, 'share', t('install.s1'), t(isIOS ? 'install.s1.ios' : 'install.s1.other')),
            step(2, 'addSquare', t('install.s2'), t('install.s2.text')),
            step(3, 'check', t('install.s3'), t('install.s3.text')),
          ),
      h('p', { class: 'form-note', text: t('install.note') }),
      h('button', { class: 'btn soft lg block', type: 'button', text: t('install.later'), onclick: () => sheet.close() }),
    ],
  });
  kv.set('installSeen', Date.now());
}
