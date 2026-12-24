// The main card and the bank cards behind it. On Home, touching the main card deals the bank cards out; each opens its own page
// under Accounts with its spending and its rules. Practice data (accounts.js): the screens always say so.
import { accounts, account, onAccounts, changed, link, unlink, freeze, totals, spentOn, BANKS, SPENDS } from './accounts.js';
import { openable, openBank } from './bank-window.js';
import { t, getLang, onLang } from '../i18n.js';
import { $, h, icon, reduceMotion } from '../shared.js';

export const peso = (n, cents) => n == null ? '' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', currencyDisplay: 'narrowSymbol', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(n);

/* ---------- engraving: fine security lines like the ones on banknotes, drawn from formulas ---------- */
const TAU = Math.PI * 2;
/** Distance from the logo's centre to its shield outline, by angle. */
const shieldRadius = (() => {
  const pts = [[24, 5.5], [39.5, 11], [39.5, 22.6]], b = [[39.5, 22.6], [39.5, 32], [33.1, 38.6], [24, 42]];
  for (let i = 1; i <= 24; i++) { const s = i / 24, u = 1 - s; pts.push([0, 1].map((k) => u ** 3 * b[0][k] + 3 * u * u * s * b[1][k] + 3 * u * s * s * b[2][k] + s ** 3 * b[3][k])); }
  const half = pts.map(([x, y]) => [x - 24, y - 23]);
  return (a) => { // walk the right half; the left mirrors it
    const dx = Math.abs(Math.cos(a)), dy = Math.sin(a);
    for (let i = 1; i < half.length; i++) {
      const [x1, y1] = half[i - 1], [x2, y2] = half[i], ex = x2 - x1, ey = y2 - y1, det = ex * dy - ey * dx;
      if (Math.abs(det) < 1e-9) continue;
      const r = (ex * y1 - ey * x1) / det, s = (dx * y1 - dy * x1) / det;
      if (r > 0 && s >= -1e-6 && s <= 1 + 1e-6) return r;
    }
    return 19;
  };
})();
const PLATES = {
  main: { x: 262, y: 88, n: 25, r: (a, i) => shieldRadius(a) * (0.35 + i * 0.36) * (1 + 0.03 * Math.cos(12 * a + i * 0.6)) },
  bbva: { x: 300, y: 20, n: 22, r: (a, i) => (14 + i * 11) * (1 + 0.05 * Math.cos(9 * a + i * 0.5)) },
  santander: { x: 250, y: 120, n: 18, r: (a, i) => (10 + i * 10) * (1 + 0.24 * Math.cos(5 * a + i * 0.22)) },
  nu: { x: 280, y: 190, n: 20, r: (a, i) => (12 + i * 12) * (1 + 0.1 * Math.cos(3 * a - i * 0.3)) },
  banorte: { x: 170, y: 250, n: 20, r: (a, i) => (60 + i * 11) * (1 + 0.03 * Math.cos(24 * a + i * 0.8)) },
  hsbc: { x: 290, y: 107, n: 16, r: (a, i) => (12 + i * 11) * (1 + 0.16 * Math.cos(6 * a + i * 0.4)) },
  azteca: { x: 270, y: 60, n: 20, r: (a, i) => (12 + i * 11) * (1 + 0.12 * Math.cos(8 * a - i * 0.45)) },
};
const plates = {};
/** The same engraving as a plain picture, for the drawn scenes. */
export const engrave = (id, color) => { plate(id); return plates[id].replace('%23000', encodeURIComponent(color)).replace('stroke-width%3D%22.7%22', 'stroke-width%3D%22.7%22%20stroke-opacity%3D%22.2%22'); };
function plate(id) {
  if (plates[id]) return plates[id];
  const { x, y, n, r } = PLATES[id] || PLATES.hsbc, STEP = 150;
  let d = '';
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < STEP; k++) { const a = (k / STEP) * TAU, q = r(a, i); d += `${k ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }
    d += 'Z';
  }
  return (plates[id] = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 214" preserveAspectRatio="xMidYMid slice"><path d="${d}" fill="none" stroke="#000" stroke-width=".7" stroke-linejoin="round"/></svg>`)}")`);
}

/* ---------- the person's own card design ---------- */
export const DESIGN_KEY = 'opvora-card';
const FINISHES = ['dusk', 'sand', 'sea', 'rose'];
let design = { finish: 'dusk', name: '' };
try { const d = JSON.parse(localStorage.getItem(DESIGN_KEY) || '{}'); design = { finish: FINISHES.includes(d.finish) ? d.finish : 'dusk', name: String(d.name || '').slice(0, 22) }; } catch { /* storage blocked or damaged */ }
const saveDesign = () => { try { localStorage.setItem(DESIGN_KEY, JSON.stringify(design)); } catch { /* storage blocked */ } };

/* ---------- one card ---------- */
const kindOf = (a) => t(a.kind === 'credit' ? 'w.owe' : 'w.have');
/** The face of a card. tag: 'button' when it can be pressed, 'div' when it is only shown. */
export function face(id, tag = 'div', attrs = {}) {
  const main = id === 'main', lines = plate(main ? 'main' : account(id)?.bank || id);
  const el = h(tag, { class: `pay${main ? ' pay--main' : ''}`, ...attrs }, h('span', { class: 'pay__in' },
    h('span', { class: 'pay__lines', 'aria-hidden': 'true', style: `-webkit-mask-image:${lines};mask-image:${lines}` }, h('i')),
    h('span', { class: 'pay__top' }, main && icon('i-logo'), h('b', { class: 'pay__name' }), h('span', { class: 'pay__sum' })),
    h('span', { class: 'pay__foot' }, h('span', { class: 'pay__a' }), h('span', { class: 'pay__b' }))));
  paint(el, id);
  return el;
}
const put = (el, sel, text) => { const x = el.querySelector(sel); if (x.textContent !== text) x.textContent = text; };
function paint(el, id) {
  if (id === 'main') {
    const all = accounts(), off = all.length > 0 && all.every((a) => a.controls.frozen);
    el.dataset.finish = design.finish; el.classList.toggle('is-off', off);
    put(el, '.pay__name', 'Guardian'); put(el, '.pay__sum', off ? t('g.cardOff') : '');
    put(el, '.pay__a', peso(totals().have, true)); put(el, '.pay__b', design.name || t('w.yourName'));
    return;
  }
  const a = account(id);
  if (!a) return;
  el.style.setProperty('--tint', BANKS[a.bank].tint); el.classList.toggle('is-off', a.controls.frozen);
  put(el, '.pay__name', BANKS[a.bank].name); put(el, '.pay__sum', a.kind === 'credit' ? t('w.owes', { n: peso(a.balance, true) }) : peso(a.balance, true));
  put(el, '.pay__a', `•••• ${a.last4}`); put(el, '.pay__b', a.controls.frozen ? t('w.isOff') : t('w.spentShort', { n: peso(spentOn(a)) }));
}

const switchRow = (id, title, sub, on, set) => h('div', { class: 'set__row' }, h('div', { class: 'set__text' }, h('h3', { id: `${id}-t` }, title), h('p', { id: `${id}-s` }, sub)),
  h('input', { class: 'switch', type: 'checkbox', role: 'switch', id, 'aria-labelledby': `${id}-t`, 'aria-describedby': `${id}-s`, ...(on ? { checked: '' } : {}), onchange: (e) => set(e.target.checked) }));

export function startWallet({ go, onDeal }) {
  const deck = $('#w-cards'), wallet = $('#wallet'), openBtn = $('#w-open'), offBtn = $('#w-off');
  let open = false;

  /* ---------- Home: one card, or all of them ---------- */
  const mainCard = face('main', 'button', { type: 'button', 'aria-controls': 'w-cards', onclick: () => deal(!open) });
  const mainSlot = h('li', { class: 'slot slot--main' }, mainCard), slots = new Map();
  deck.append(mainSlot);
  function sync() {
    for (const [id, li] of slots) if (!account(id)) { li.remove(); slots.delete(id); }
    accounts().forEach((a, i) => {
      if (!slots.has(a.id)) { const li = h('li', { class: 'slot' }, face(a.id, 'button', { type: 'button', onclick: () => go(`#/accounts/${a.id}`) })); slots.set(a.id, li); deck.append(li); }
      const li = slots.get(a.id); li.style.setProperty('--i', i + 1); li.inert = !open; paint(li.firstChild, a.id);
    });
    paint(mainCard, 'main');
    mainCard.setAttribute('aria-expanded', String(open));
    wallet.dataset.open = open; document.body.toggleAttribute('data-dealt', open);
    openBtn.textContent = t(open ? 'w.close' : 'w.open'); openBtn.setAttribute('aria-expanded', String(open)); openBtn.hidden = !accounts().length;
    const off = accounts().length && accounts().every((a) => a.controls.frozen);
    offBtn.hidden = !accounts().length; offBtn.textContent = t(off ? 'w.allOn' : 'w.allOff'); offBtn.dataset.off = String(!!off);
    const sum = totals();
    $('#w-spent').textContent = accounts().length ? [t('w.spent', { n: peso(sum.spent) }), sum.owe && t('w.oweAll', { n: peso(sum.owe) })].filter(Boolean).join(' ') : t('w.none');
    const parts = SPENDS.map((k) => [k, accounts().reduce((n, a) => n + a.spent[k], 0)]);
    $('#w-bar').replaceChildren(...parts.map(([k, n]) => h('i', { 'data-kind': k, style: `flex-grow:${n}` })));
    $('#w-key').replaceChildren(...parts.map(([k, n]) => h('div', { 'data-kind': k }, h('dt', {}, t(`sp.${k}`)), h('dd', {}, peso(n)))));
    $('#w-bar').hidden = $('#w-key').hidden = !sum.spent;
  }
  /** Deal the cards out, or gather them. Starts from wherever each card is on screen right now, so it can be reversed halfway. */
  function deal(next) {
    if (next === open) return;
    const all = [mainSlot, ...slots.values()], from = all.map((el) => el.getBoundingClientRect());
    all.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    open = next; sync(); onDeal();
    if (reduceMotion()) return;
    const to = all.map((el) => el.getBoundingClientRect());
    all.forEach((el, i) => el.animate([{ transform: `translate(${from[i].left - to[i].left}px, ${from[i].top - to[i].top}px) scale(${from[i].width / to[i].width})` }, { transform: 'none' }],
      { duration: 460, delay: open ? i * 26 : (all.length - 1 - i) * 18, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }));
  }
  openBtn.addEventListener('click', () => deal(!open));
  offBtn.addEventListener('click', () => freeze('all', offBtn.dataset.off !== 'true'));

  /* ---------- Accounts: the list ---------- */
  /** The top of a card, sticking out of the wallet. */
  const pocketed = (href, lines, attrs, name, sub, money, off) => h('li', {}, h('a', { class: `poke${off ? ' is-off' : ''}`, href, ...attrs },
    h('span', { class: 'pay__lines', 'aria-hidden': 'true', style: `-webkit-mask-image:${plate(lines)};mask-image:${plate(lines)}` }, h('i')),
    h('span', { class: 'mv__main' }, h('b', {}, name), h('span', {}, sub)), h('b', { class: 'mv__n' }, peso(money, true)), icon('i-chevron')));
  function paintList() {
    $('#acc-rows').replaceChildren(
      pocketed('#/accounts/guardian', 'main', { 'data-finish': design.finish }, 'Guardian', t('acc.mainSub'), totals().have),
      ...accounts().map((a) => pocketed(`#/accounts/${a.id}`, a.bank, { style: `--tint:${BANKS[a.bank].tint}` }, BANKS[a.bank].name, a.controls.frozen ? t('w.isOff') : a.kind === 'credit' ? kindOf(a) : `•••• ${a.last4}`, a.balance, a.controls.frozen)));
    $('#acc-link').hidden = !choices().length;
  }

  /* ---------- Accounts: one card ---------- */
  let shown = null;
  function paintOne(id) {
    shown = id;
    const box = $('#acc-one'), main = id === 'guardian', a = account(id);
    if (!main && !a) return false;
    const spends = SPENDS.map((k) => [k, main ? accounts().reduce((n, x) => n + x.spent[k], 0) : a.spent[k]]), top = Math.max(1, ...spends.map((s) => s[1]));
    const total = main ? totals().spent : spentOn(a);
    box.replaceChildren(...[
      h('a', { class: 'back', href: '#/accounts' }, icon('i-back'), h('span', {}, t('app.nav.accounts'))),
      h('div', { class: 'one' },
        h('div', { class: 'one__card' }, face(main ? 'main' : id)),
        h('div', { class: 'one__head' }, h('h1', { tabindex: '-1' }, main ? t('acc.main') : BANKS[a.bank].name), h('p', { class: 'lead' }, main ? t('acc.mainLead') : `${a.balance == null ? `•••• ${a.last4}` : `${kindOf(a)}: ${peso(a.balance, true)}`}`))),
      main && h('section', { class: 'set panel', 'aria-labelledby': 'one-design' }, h('h2', { id: 'one-design' }, t('acc.design')),
        h('div', { class: 'finishes', role: 'group', 'aria-label': t('acc.design') }, FINISHES.map((f) => h('button', { type: 'button', 'aria-pressed': String(f === design.finish), 'data-finish': f, onclick: (e) => { design.finish = f; saveDesign(); changed(); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, h('i'), t(`fin.${f}`)))),
        h('label', { class: 'field' }, h('span', {}, t('acc.name')), h('input', { type: 'text', id: 'card-name', maxlength: 22, autocomplete: 'off', placeholder: t('w.yourName'), value: design.name, oninput: (e) => { design.name = e.target.value.trimStart(); saveDesign(); paint(box.querySelector('.pay'), 'main'); paint(mainCard, 'main'); } }))),
      h('section', { class: 'set panel', 'aria-labelledby': 'one-spent' }, h('h2', { id: 'one-spent' }, t('acc.spent', { n: peso(total) })),
        h('dl', { class: 'spends' }, spends.map(([k, n]) => h('div', {}, h('dt', {}, t(`sp.${k}`)), h('dd', {}, peso(n)), n > 0 && h('i', { 'aria-hidden': 'true', 'data-kind': k, style: `transform:scaleX(${(n / top).toFixed(3)})` }))))),
      h('section', { class: 'set panel', 'aria-labelledby': 'one-rules' }, h('h2', { id: 'one-rules' }, t('acc.rules')),
        main ? switchRow('r-on', t('r.allOn'), t('r.allOnSub'), !(accounts().length && accounts().every((x) => x.controls.frozen)), (v) => freeze('all', !v))
          : a.live ? h('div', { class: 'live' }, h('p', {}, t(a.controls.frozen ? 'r.liveOff' : 'r.liveOn')), h('button', { class: 'go', type: 'button', onclick: (e) => { e.currentTarget.disabled = true; freeze(id, !a.controls.frozen); setTimeout(() => shown === id && paintOne(id), 12e3); } }, t(a.controls.frozen ? 'g.cardOn' : 'r.liveDo')))
          : [switchRow('r-on', t('r.on'), t('r.onSub'), !a.controls.frozen, (v) => freeze(id, !v)),
            switchRow('r-net', t('r.online'), t('r.onlineSub'), a.controls.online, (v) => { a.controls.online = v; changed(); }),
            switchRow('r-far', t('r.abroad'), t('r.abroadSub'), a.controls.abroad, (v) => { a.controls.abroad = v; changed(); }),
            h('div', { class: 'set__row' }, h('div', { class: 'set__text' }, h('h3', {}, t('r.cap')), h('p', {}, t('r.capSub'))),
              h('select', { id: 'r-cap', 'aria-label': t('r.cap'), onchange: (e) => { a.controls.cap = e.target.value ? Number(e.target.value) : null; changed(); } }, [null, 500, 2000, 10000].map((n) => h('option', { value: n ?? '', ...(n === a.controls.cap ? { selected: '' } : {}) }, n ? peso(n) : t('r.noCap')))))]),
      h('p', { class: 'aside-note' }, t(main ? 'acc.truthMain' : a.live ? 'acc.truthLive' : 'acc.truth', { bank: a ? BANKS[a.bank].name : '' })),
      !main && h('button', { class: 'btn btn--line', type: 'button', onclick: (e) => { const b = e.currentTarget; if (b.classList.contains('is-armed')) { go('#/accounts'); unlink(id); } else { b.classList.add('is-armed'); b.textContent = t('acc.unlinkSure'); setTimeout(() => { if (b.isConnected) { b.classList.remove('is-armed'); b.textContent = t('acc.unlink'); } }, 4000); } } }, t('acc.unlink')),
    ].filter(Boolean));
    return true;
  }

  /* ---------- linking a (practice) account ---------- */
  const sheet = $('#link'), sheetIn = $('#link-in');
  /** Banks still to add: with the helper, the ones it can really open; without it, practice accounts. */
  const real = () => openable().length > 0;
  function choices() { return real() ? openable().filter((b) => BANKS[b.id] && !accounts().some((a) => a.live && a.bank === b.id)).map((b) => b.id) : Object.keys(BANKS).filter((b) => !BANKS[b].live && !accounts().some((a) => a.bank === b)); }
  function chooseBank() {
    sheetIn.replaceChildren(h('h2', { id: 'link-title', tabindex: '-1' }, t('ln.title')), h('p', {}, t(real() ? 'ln.subReal' : 'ln.sub')),
      h('ul', { class: 'banks' }, choices().map((id) => [id, BANKS[id]]).map(([id, b]) => h('li', {}, h('button', { type: 'button', class: 'arow', onclick: () => confirmBank(id) }, h('span', { class: 'arow__card', style: `--tint:${b.tint}` }), h('b', { class: 'mv__main' }, b.name), icon('i-chevron'))))),
      h('button', { class: 'btn btn--quiet', type: 'button', onclick: () => sheet.close() }, t('home.cancel')));
  }
  function confirmBank(id) {
    const name = BANKS[id].name;
    sheetIn.replaceChildren(h('h2', { id: 'link-title', tabindex: '-1' }, t('ln.ok', { bank: name })),
      h('ul', { class: 'ticks' }, [1, 2, 3].map((n) => h('li', {}, icon(n === 3 ? 'i-shield' : 'i-tick'), h('span', {}, t(real() && n === 1 ? 'ln.real1' : `ln.${n}`))))),
      h('p', { class: 'aside-note' }, t(real() ? (id === 'practica' ? 'ln.practice' : 'ln.realNote') : 'ln.demo', { bank: name })),
      h('div', { class: 'sheet__do' }, h('button', { class: 'go', type: 'button', onclick: () => { if (real()) { openBank(id); return opened(name); } sheet.close(); link(id); go(`#/accounts/${id}`); } }, t(real() ? 'ln.goReal' : 'ln.go')), h('button', { class: 'btn btn--quiet', type: 'button', onclick: chooseBank }, t('app.back'))));
    $('#link-title').focus();
  }
  function opened(name) {
    sheetIn.replaceChildren(h('h2', { id: 'link-title', tabindex: '-1' }, t('ln.opened', { bank: name })), h('p', {}, t('ln.openedSub')), h('div', { class: 'sheet__do' }, h('button', { class: 'go', type: 'button', onclick: () => sheet.close() }, t('al.ok'))));
    $('#link-title').focus();
  }
  const openLink = () => { chooseBank(); sheet.showModal(); };
  $('#acc-link').addEventListener('click', openLink); $('#w-link').addEventListener('click', openLink);
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

  // a switch keeps its place, focus and movement: when a rule changes only the card is repainted, the page is not rebuilt
  let wasOff = null;
  onAccounts(() => { sync(); paintList(); const live = shown && account(shown); if (live?.live && wasOff !== live.controls.frozen) { wasOff = live.controls.frozen; paintOne(shown); } const c = shown && $('#acc-one .pay'); if (c) paint(c, shown === 'guardian' ? 'main' : shown); });
  onLang(() => { sync(); paintList(); if (shown) paintOne(shown); });
  sync(); paintList();
  return {
    mainCard,
    close: () => deal(false),
    /** #/accounts, or #/accounts/<bank>. */
    show(id) { const one = !!id && paintOne(id); $('#acc-list').hidden = one; $('#acc-one').hidden = !one; if (!one) { shown = null; paintList(); } },
  };
}
