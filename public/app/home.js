// The Guardian's home: a pretend bank whose movements are judged for real by guard.js.
// Everything shown here is a demo and says so. No real account, card or person is involved, and nothing leaves the page.
import { assess, understand } from './guard.js';
import { t, getLang, onLang } from '../i18n.js';
import { $, h, icon, reduceMotion } from '../shared.js';

const HOUR = 3600e3;
const peso = (n, cents) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', currencyDisplay: 'narrowSymbol', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(n);
const clock = (ms) => new Intl.DateTimeFormat(getLang() === 'es' ? 'es-MX' : 'en', { hour: 'numeric', minute: '2-digit' }).format(ms);
const ICON = { bag: 'i-bag', bus: 'i-bus', coin: 'i-coin', bolt: 'i-bolt', phone: 'i-mobile', person: 'i-person', card: 'i-card', pin: 'i-pin' };
const chip = (name) => h('span', { class: 'ic', 'aria-hidden': 'true' }, icon(ICON[name]));
/** A floating tile: glass at the back, text above it, icon nearest to you. */
const tile = (name, title, sub, onclick) => h('button', { type: 'button', class: 'tile', onclick }, h('span', { class: 'tile__body' }, h('span', { class: 'tile__glass' }), chip(name), h('span', { class: 'tile__text' }, h('b', {}, title), h('span', {}, sub))));
/** The main button: label, and an icon in its own disc. */
const go = (label, name, { kind = '', ...attrs } = {}) => h('button', { class: `go ${kind}`, type: 'button', ...attrs }, h('span', { class: 'go__label' }, label), h('span', { class: 'go__ic' }, icon(name)));

/** Words rise one after another. Screen readers still get the plain sentence. */
export function rise(el, text = el.textContent) {
  if (el.dataset.said === text) return;
  el.dataset.said = text;
  const words = text.split(' ');
  el.replaceChildren(...words.flatMap((w, i) => [h('span', { class: 'rise' }, h('span', { style: `animation-delay:${i * 70}ms` }, w)), ' ', /[.?!]$/.test(w) && i < words.length - 1 && h('br')]).filter(Boolean)); // each sentence on its own line
}

/** Animations are decoration: whatever happens to them, the app carries on after `ms`. */
const within = (ms, p) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);

const ORDINARY = [['market', 486, 'bag'], ['bus', 38, 'bus'], ['pharmacy', 212, 'bag'], ['light', 640, 'bolt'], ['coffee', 74, 'coin'], ['topup', 150, 'phone'], ['bakery', 96, 'bag'], ['water', 318, 'bolt']];
const habits = { usual: 420, merchants: ORDINARY.map((x) => x[0]), devices: ['mine'], trusted: [{ name: 'Sofía', city: 'Madrid' }] };
const TRIALS = {
  charge: { icon: 'card', event: () => ({ type: 'payment', merchant: 'electronics', amount: 18900, hour: 3, km: 4, recent: 0 }), when: '3:12' },
  burst: { icon: 'bag', event: () => ({ type: 'payment', merchant: 'gifts', amount: 1290, hour: 17, km: 6, recent: 7 }) },
  far: { icon: 'phone', event: () => ({ type: 'login', city: 'Lisboa', km: 8700, hour: 13, device: 'other', person: habits.trusted.find((p) => p.city === 'Lisboa')?.name }) },
  friend: { icon: 'person', event: () => ({ type: 'login', city: 'Madrid', km: 9000, hour: 13, device: 'other', person: 'Sofía' }) },
};

export function startHome({ guardian, isHome, attachHome }) {
  const title = $('#g-title'), sub = $('#g-sub'), reset = $('#g-reset'), dialog = $('#alert'), bodyBox = $('#alert-body');
  let balance = 24318.4, shownBalance = balance, pass = null, cardOff = false, busy = false, checked = 128, turn = 0;
  const now = Date.now();
  let feed = [['coffee', 74, 'coin', 26], ['bus', 38, 'bus', 71], ['market', 486, 'bag', 190], ['light', 640, 'bolt', 320]].map(([k, a, i, min]) => ({ key: k, amount: a, icon: i, at: now - min * 6e4, state: 'ok' }));

  /* ---------- paint ---------- */
  const mood = () => (cardOff ? 'careful' : pass ? 'relaxed' : 'calm');
  function paintHead() {
    if (pass && pass.until <= Date.now()) pass = null;
    const k = cardOff ? 'off' : pass ? pass.why : 'ok';
    rise(title, t(`g.${k}.title`));
    sub.textContent = t(`g.${k}.sub`, { time: pass ? (pass.why === 'travel' ? new Intl.DateTimeFormat(getLang() === 'es' ? 'es-MX' : 'en', { weekday: 'long' }).format(pass.until) : clock(pass.until)) : '' });
    reset.hidden = !pass || cardOff;
    reset.textContent = t('g.back');
    if (isHome()) guardian?.mood(mood());
  }
  const name = (e) => (e.type === 'login' ? t('g.login', { who: e.person || t('g.unknown') }) : t(`shop.${e.key}`));
  function paintFeed(fresh) {
    $('#g-feed').replaceChildren(...feed.slice(0, 5).map((e, i) => h('li', { class: `mv mv--${e.state}${fresh && !i ? ' is-new' : ''}` },
      chip(e.icon),
      h('span', { class: 'mv__main' }, h('b', {}, name(e)), h('span', {}, `${clock(e.at)} · ${t(`g.st.${e.state}`)}`)),
      h('b', { class: 'mv__n' }, e.type === 'login' ? e.city : `-${peso(e.amount)}`))));
    $('#g-count').textContent = t('g.count', { n: checked });
  }
  function paintCard() {
    $('#g-card').classList.toggle('is-off', cardOff);
    $('#g-cardstate').textContent = t(cardOff ? 'g.cardOff' : 'g.cardLive');
    $('#g-cardon').hidden = !cardOff;
    const from = shownBalance, to = balance, t0 = performance.now(), el = $('#g-balance');
    const roll = (at) => { const k = reduceMotion() ? 1 : Math.min(1, Math.max(0, (at - t0) / 800)); shownBalance = from + (to - from) * (1 - (1 - k) ** 4); el.textContent = peso(shownBalance, true); if (k < 1 && to === balance) requestAnimationFrame(roll); };
    if (document.hidden) { shownBalance = to; el.textContent = peso(to, true); } else roll(t0);
  }
  function paintTry() {
    $('#g-try').replaceChildren(...Object.entries(TRIALS).map(([id, x]) => tile(x.icon, t(`try.${id}`), t(`try.${id}.sub`), () => run(id))));
  }
  function paintTrust() {
    $('#g-trust').replaceChildren(...habits.trusted.map((p) => h('li', {}, chip('person'), h('span', { class: 'mv__main' }, h('b', {}, p.name), h('span', {}, t('g.from', { city: p.city }))),
      h('button', { class: 'btn btn--line btn--sm', type: 'button', 'aria-label': t('g.removeName', { name: p.name }), onclick: () => { habits.trusted = habits.trusted.filter((q) => q !== p); paintTrust(); } }, t('g.remove')))),
    ...(habits.trusted.some((p) => p.name === 'Sofía') ? [] : [h('li', {}, chip('person'), h('span', { class: 'mv__main' }, h('b', {}, 'Sofía'), h('span', {}, t('g.from', { city: 'Madrid' }))),
      h('button', { class: 'btn btn--lichen btn--sm', type: 'button', onclick: () => { habits.trusted.push({ name: 'Sofía', city: 'Madrid' }); paintTrust(); } }, t('g.add')))]));
  }
  function log(entry) { feed.unshift({ at: Date.now(), ...entry }); feed.length = Math.min(feed.length, 12); checked++; paintFeed(true); }

  /* ---------- movements ---------- */
  const label = (e) => (e.type === 'login' ? { title: t('g.newLogin'), value: e.city } : { title: t(`shop.${e.merchant}`), value: peso(e.amount) });
  let next = 0;
  async function ordinary() {
    if (busy || cardOff || !isHome() || document.hidden || dialog.open) return;
    const [merchant, base, ic] = ORDINARY[next++ % ORDINARY.length], amount = Math.round(base * (0.8 + Math.random() * 0.45));
    const e = { type: 'payment', merchant, amount, hour: 13, km: 2, recent: 1 };
    if (assess(e, habits, pass).hold) return;
    const mine = turn;
    await within(6000, guardian?.pass(label(e)));
    if (mine !== turn) return; // something more important happened meanwhile
    balance -= amount; paintCard(); log({ key: merchant, amount, icon: ic, state: 'ok' });
  }
  setInterval(ordinary, 6200);
  setInterval(() => { if (pass && pass.until <= Date.now()) paintHead(); }, 30e3);

  async function run(id) {
    if (busy) return;
    busy = true; turn++;
    const { event, icon: ic, when } = TRIALS[id], e = event(), verdict = assess(e, habits, pass);
    const entry = { type: e.type, key: e.merchant, amount: e.amount, city: e.city, person: e.person, icon: ic };
    try {
      if (e.type === 'payment' && cardOff) { log({ ...entry, state: 'blocked' }); return; }
      if (!verdict.hold) {
        scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
        await within(6000, guardian?.pass(label(e)));
        if (e.type === 'payment') { balance -= e.amount; paintCard(); }
        log({ ...entry, state: verdict.trusted ? 'trusted' : 'ok' });
        return;
      }
      await alarm(e, entry, verdict, when);
    } finally { busy = false; }
  }

  /* ---------- the alarm ---------- */
  function alarm(e, entry, verdict, when) {
    return new Promise((done) => {
      const finish = () => { dialog.close(); scrollTo({ top: 0, behavior: 'instant' }); attachHome(); paintHead(); paintCard(); paintTrust(); done(); };
      const say = (step, ...kids) => {
        dialog.dataset.step = step;
        bodyBox.replaceChildren(...kids.filter(Boolean));
        const h1 = bodyBox.querySelector('h1');
        if (h1) { h1.id = 'alert-title'; h1.tabIndex = -1; rise(h1); h1.focus({ preventScroll: true }); }
        dialog.firstElementChild.scrollTop = 0;
        guardian?.aim();
      };
      const allow = (state = 'ok') => { guardian?.release(true); if (e.type === 'payment') balance -= e.amount; log({ ...entry, state }); finish(); };
      const pill = () => h('p', { class: 'pill' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), t('g.demo'));

      const ask = () => {
        navigator.vibrate?.([120, 60, 120]);
        say('ask', pill(), h('h1', {}, t('al.title')),
          h('div', { class: 'ticket' }, chip(entry.icon),
            h('span', { class: 'mv__main' }, h('b', {}, e.type === 'login' ? t('al.login', { city: e.city }) : peso(e.amount)), h('span', {}, e.type === 'login' ? t('al.unknownPhone') : [t(`shop.${e.merchant}`), when && t('al.night', { time: when })].filter(Boolean).join(' · ')))),
          h('ul', { class: 'why' }, verdict.reasons.map((r) => h('li', {}, t(`why.${r.id}`, { n: r.n?.toLocaleString('en-US') })))),
          h('div', { class: 'duo' },
            go(t('al.no'), 'i-cross', { kind: 'go--no', onclick: stop }),
            go(t(e.type === 'login' ? 'al.yesLogin' : 'al.yes'), 'i-tick', { kind: 'go--yes', onclick: e.type === 'login' ? who : why })),
          h('p', { class: 'fine' }, t(e.type === 'login' ? 'al.waitLogin' : 'al.wait')));
      };
      const answer = (reason) => {
        if (reason === 'shopping') pass = { why: 'shopping', until: Date.now() + 3 * HOUR };
        if (reason === 'travel') pass = { why: 'travel', until: Date.now() + 7 * 24 * HOUR };
        allow();
      };
      const why = () => {
        const input = h('input', { id: 'al-say', type: 'text', maxlength: 160, autocomplete: 'off', placeholder: t('al.sayPh') }), oops = h('p', { class: 'notice', role: 'status', hidden: '' });
        say('why', h('h1', {}, t('al.whyTitle')),
          h('div', { class: 'picks' }, [['shopping', 'bag'], ['travel', 'pin'], ['family', 'person']].map(([k, ic]) => tile(ic, t(`al.${k}`), t(`al.${k}.sub`), () => answer(k)))),
          h('form', { class: 'sayit', onsubmit: (ev) => { ev.preventDefault(); const k = understand(input.value); if (k) answer(k); else { oops.hidden = false; oops.textContent = t('al.unclear'); input.focus(); } } },
            h('label', { for: 'al-say' }, t('al.say')), h('div', {}, input, h('button', { class: 'btn btn--lichen btn--icon', type: 'submit', 'aria-label': t('chat.send') }, icon('i-send'))), oops),
          h('button', { class: 'btn btn--glass', type: 'button', onclick: stop }, t('al.changed')));
      };
      const who = () => {
        const input = h('input', { id: 'al-who', type: 'text', maxlength: 40, autocomplete: 'off', placeholder: t('al.whoPh') });
        say('why', h('h1', {}, t('al.whoTitle')), h('p', { class: 'lead' }, t('al.whoSub', { city: e.city })),
          h('form', { class: 'sayit', onsubmit: (ev) => { ev.preventDefault(); const n = input.value.trim(); if (!n) return input.focus(); if (!habits.trusted.some((p) => p.name === n && p.city === e.city)) habits.trusted.push({ name: n, city: e.city }); entry.person = n; allow('trusted'); } },
            h('label', { for: 'al-who' }, t('al.whoLabel')), h('div', {}, input), go(t('al.whoGo'), 'i-tick', { type: 'submit' })),
          h('button', { class: 'btn btn--glass', type: 'button', onclick: stop }, t('al.dunno')));
      };
      const stop = () => {
        guardian?.release(false); guardian?.mood('safe');
        if (e.type === 'payment') cardOff = true;
        log({ ...entry, state: 'stopped' });
        const kind = e.type === 'login' ? 'login' : 'pay';
        say('done', h('h1', {}, t(`al.${kind}.done`)),
          h('ol', { class: 'steps' }, [1, 2, 3].map((n) => h('li', {}, t(`al.${kind}.${n}`)))),
          go(t('al.ok'), 'i-tick', { onclick: finish }),
          h('p', { class: 'fine' }, t('al.real')));
      };

      bodyBox.replaceChildren(h('h1', { id: 'alert-title', class: 'sr-only' }, t('al.title')));
      dialog.dataset.step = 'catch';
      dialog.showModal();
      if (!guardian) return ask();
      guardian.attach($('#alert-stage'));
      within(4000, guardian.hold(label(e))).then(ask);
    });
  }
  dialog.addEventListener('cancel', (ev) => ev.preventDefault()); // Esc must not count as an answer

  reset.addEventListener('click', () => { pass = null; paintHead(); });
  $('#g-cardon').addEventListener('click', () => { cardOff = false; paintCard(); paintHead(); });
  const all = () => { paintHead(); paintFeed(); paintCard(); paintTry(); paintTrust(); };
  onLang(all); all();
  setTimeout(ordinary, 1400);
  return { mood, shown: paintHead };
}
