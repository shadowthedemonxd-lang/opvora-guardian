// The Guardian's home: a pretend bank whose movements are judged for real by guard.js.
// Everything shown here is a demo and says so. No real account, card or person is involved, and nothing leaves the page.
import { assess, decide, nightOf, refusedBy, understand, WAIT } from './guard.js';
import { accounts, account, freeze, pay, onAccounts, BANKS } from './accounts.js';
import { peso, engrave, face } from './wallet.js';
import { art } from './art.js';
import { billName } from './chat.js';
import { answerCase, asleep, showWindow, tellHelper, turnOff, turnOn, watch } from './bank-window.js';
import { t, getLang, onLang } from '../i18n.js';
import { $, h, icon, reduceMotion } from '../shared.js';

const HOUR = 3600e3;
const clock = (ms) => new Intl.DateTimeFormat(getLang() === 'es' ? 'es-MX' : 'en', { hour: 'numeric', minute: '2-digit' }).format(ms);
const ICON = { bag: 'i-bag', bus: 'i-bus', coin: 'i-coin', bolt: 'i-bolt', phone: 'i-mobile', person: 'i-person', card: 'i-card', pin: 'i-pin' };
const chip = (name, tint) => h('span', { class: 'ic', 'aria-hidden': 'true', ...(tint ? { style: `--tint:${tint}` } : {}) }, icon(ICON[name]));
/** A situation, as a drawn scene you can press. */
const scene = (id, title, sub, onclick) => h('button', { type: 'button', class: `scene scene--${id}`, style: `--lines:${engrave(SCENE_LINES[id], id === 'friend' ? '#4b3a22' : '#fff')}`, onclick }, art(id), h('span', { class: 'scene__say' }, h('b', {}, title), h('span', {}, sub)));
const SCENE_LINES = { charge: 'main', burst: 'santander', far: 'nu', friend: 'azteca' };
/** A choice: what it is, what it does. */
const tile = (name, title, sub, onclick) => h('button', { type: 'button', class: 'tile', onclick }, chip(name), h('span', { class: 'mv__main' }, h('b', {}, title), h('span', {}, sub)), icon('i-chevron'));
/** The main button. */
const go = (label, name, { kind = '', ...attrs } = {}) => h('button', { class: `go ${kind}`, type: 'button', ...attrs }, name && icon(name), h('span', {}, label));

/** Says something new in a headline: each sentence on its own line, with one quiet fade. */
export function rise(el, text = el.textContent) {
  if (el.dataset.said === text) return;
  const first = !el.dataset.said;
  el.dataset.said = text;
  el.replaceChildren(...text.split(/(?<=[.?!]) /).flatMap((x, i) => (i ? [h('br'), x] : [x])));
  if (!first && !reduceMotion()) el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}

/** Animations are decoration: whatever happens to them, the app carries on after `ms`. */
const within = (ms, p) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);

const ORDINARY = [['market', 486, 'bag'], ['bus', 38, 'bus'], ['pharmacy', 212, 'bag'], ['light', 640, 'bolt'], ['coffee', 74, 'coin'], ['topup', 150, 'phone'], ['bakery', 96, 'bag'], ['water', 318, 'bolt']];
const habits = { usual: 420, merchants: ORDINARY.map((x) => x[0]), devices: ['mine'], trusted: [{ name: 'Sofía', city: 'Madrid' }], bills: [] };
const TRIALS = {
  charge: { icon: 'card', event: () => ({ type: 'payment', merchant: 'electronics', amount: 18900, hour: 3, km: 4, recent: 0, online: true }), when: '3:12', from: 'bbva' },
  burst: { icon: 'bag', event: () => ({ type: 'payment', merchant: 'gifts', amount: 1290, hour: 17, km: 6, recent: 7 }), from: 'nu' },
  far: { icon: 'phone', event: () => ({ type: 'login', city: 'Lisboa', km: 8700, hour: 13, device: 'other', person: habits.trusted.find((p) => p.city === 'Lisboa')?.name }), from: 'santander' },
  friend: { icon: 'person', event: () => ({ type: 'login', city: 'Madrid', km: 9000, hour: 13, device: 'other', person: 'Sofía' }), from: 'bbva' },
};

/** chat(): the conversation (chat.js), where Guardian tells what it did. */
const AUTO = 'opvora-auto', BILLS = 'opvora-bills', NIGHT = 'opvora-night';
export function startHome({ guardian, isHome, attachHome, chat }) {
  const title = $('#g-title'), sub = $('#g-sub'), reset = $('#g-reset'), dialog = $('#alert'), bodyBox = $('#alert-body');
  const saved = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }, save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage blocked */ } };
  let auto = true;
  try { auto = localStorage.getItem(AUTO) !== 'no'; } catch { /* storage blocked */ }
  /** Spending the person said is coming. Kept on this device until it arrives or expires. */
  const bills = saved(BILLS, []); habits.bills = (Array.isArray(bills) ? bills : []).filter((b) => b && b.until > Date.now() && Array.isArray(b.words));
  const night = { on: false, from: '23:00', to: '07:00', ...saved(NIGHT, {}) };
  const told = () => tellHelper({ auto, pass, bills: habits.bills, night, lang: getLang() });
  let pass = null, busy = false, checked = 128, turn = 0;
  const live = () => accounts().filter((a) => !a.controls.frozen && !a.live), off = () => accounts().filter((a) => a.controls.frozen);
  const now = Date.now();
  let feed = [['coffee', 74, 'coin', 26, 'nu'], ['bus', 38, 'bus', 71, 'bbva'], ['market', 486, 'bag', 190, 'bbva'], ['light', 640, 'bolt', 320, 'santander']].map(([k, a, i, min, bank]) => ({ key: k, amount: a, icon: i, at: now - min * 6e4, state: 'ok', bank }));

  /* ---------- paint ---------- */
  const mood = () => (asleep() || off().length ? 'careful' : pass ? 'relaxed' : 'calm');
  function paintHead() {
    if (pass && pass.until <= Date.now()) pass = null;
    const out = off(), k = !accounts().length ? 'empty' : asleep() ? asleep().why : out.length > 1 ? 'offs' : out.length ? 'off' : pass ? pass.why : 'ok', say = { n: k === 'offs' ? out.length : accounts().length, bank: out[0] ? BANKS[out[0].bank].name : '' };
    rise(title, t(`g.${k}.title`, say));
    sub.textContent = t(`g.${k}.sub`, { ...say, time: pass ? (pass.why === 'travel' ? new Intl.DateTimeFormat(getLang() === 'es' ? 'es-MX' : 'en', { weekday: 'long' }).format(pass.until) : clock(pass.until)) : '' });
    reset.hidden = k !== 'window' && !out.length && !pass;
    reset.textContent = t(k === 'window' ? 'g.window.go' : out.length > 1 ? 'w.allOn' : out.length ? 'g.cardOn' : 'g.back');
    if (isHome()) guardian()?.mood(mood());
  }
  const shop = (e) => e.text || t(`shop.${e.key || e.merchant}`);
  const name = (e) => (e.type === 'login' ? t('g.login', { who: e.person || t('g.unknown') }) : shop(e));
  function paintFeed(fresh) {
    $('#g-feed').replaceChildren(...feed.slice(0, 5).map((e, i) => h('li', { class: `mv mv--${e.state}${fresh && !i ? ' is-new' : ''}` },
      chip(e.icon, BANKS[e.bank]?.tint),
      h('span', { class: 'mv__main' }, h('b', {}, name(e)), h('span', {}, [BANKS[e.bank]?.name, e.state === 'ok' ? clock(e.at) : t(`g.st.${e.state}`)].filter(Boolean).join(', '))),
      h('b', { class: 'mv__n' }, e.type === 'login' ? e.city : `-${peso(e.amount)}`))));
    $('#g-count').replaceChildren(...[t('g.checked'), String(checked)].map((x) => h('span', {}, x)));
    if (fresh && !reduceMotion()) { // the receipt feeds out one line
      const list = $('#g-feed'), line = list.firstChild.offsetHeight;
      list.animate([{ transform: `translateY(${-line}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
  }
  function paintTry() {
    $('#g-try').replaceChildren(...Object.entries(TRIALS).map(([id, x]) => scene(id, t(`try.${id}`), t(`try.${id}.sub`), () => run(id))));
  }
  function paintTrust() {
    $('#g-trust').replaceChildren(...habits.trusted.map((p) => h('li', {}, h('span', { class: 'face', 'aria-hidden': 'true' }, p.name[0]), h('span', { class: 'mv__main' }, h('b', {}, p.name), h('span', {}, t('g.from', { city: p.city }))),
      h('button', { class: 'btn btn--line btn--sm', type: 'button', 'aria-label': t('g.removeName', { name: p.name }), onclick: () => { habits.trusted = habits.trusted.filter((q) => q !== p); paintTrust(); } }, t('g.remove')))),
    ...(habits.trusted.some((p) => p.name === 'Sofía') ? [] : [h('li', {}, h('span', { class: 'face face--out', 'aria-hidden': 'true' }, 'S'), h('span', { class: 'mv__main' }, h('b', {}, 'Sofía'), h('span', {}, t('g.from', { city: 'Madrid' }))),
      h('button', { class: 'btn btn--line btn--sm', type: 'button', onclick: () => { habits.trusted.push({ name: 'Sofía', city: 'Madrid' }); paintTrust(); } }, t('g.add')))]));
  }
  function show(el) { el.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }); }
  function log(entry) { feed.unshift({ at: Date.now(), ...entry }); feed.length = Math.min(feed.length, 12); checked++; paintFeed(true); return feed[0]; }

  /* ---------- movements ---------- */
  const label = (e) => (e.type === 'login' ? { title: t('g.newLogin'), value: e.city } : { title: shop(e), value: peso(e.amount) });
  let next = 0;
  async function ordinary() {
    if (busy || !live().length || !isHome() || document.hidden || dialog.open) return;
    const [merchant, base, ic] = ORDINARY[next++ % ORDINARY.length], amount = Math.round(base * (0.8 + Math.random() * 0.45));
    const from = live()[next % live().length], e = { type: 'payment', merchant, amount, hour: 13, km: 2, recent: 1 };
    if (refusedBy(e, from.controls, pass) || assess(e, habits, pass).hold) return;
    const mine = turn;
    await within(6000, guardian()?.pass(label(e)));
    if (mine !== turn) return; // something more important happened meanwhile
    if (from.controls.frozen || !account(from.id)) return;
    pay(from, merchant, amount); log({ key: merchant, amount, icon: ic, state: 'ok', bank: from.bank });
  }
  setInterval(ordinary, 9000);
  setInterval(() => { if (pass && pass.until <= Date.now()) paintHead(); }, 30e3);

  async function run(id) {
    const from = account(TRIALS[id].from) || accounts()[0];
    if (busy || !from) return;
    const { event, icon: ic, when } = TRIALS[id], e = event();
    await handle(e, { type: e.type, key: e.merchant, amount: e.amount, city: e.city, person: e.person, icon: ic, bank: from.bank }, from, when);
  }
  /** One movement, from a trial or from the bank window: refuse it, let it by, or raise the alarm. */
  async function handle(e, entry, from, when, trouble) {
    busy = true; turn++;
    const judged = assess(e, habits, pass), verdict = from.live ? { hold: !!trouble, reasons: trouble?.reasons, bill: !trouble && judged.bill } : judged, no = !from.live && refusedBy(e, from.controls, pass);
    try {
      if (no) { log({ ...entry, state: no }); show($('#g-feed').firstChild); $('#g-said').textContent = `${name(entry)}. ${t(`g.st.${no}`)}`; return; }
      if (verdict.hold) { const sure = trouble ? trouble.status !== 'asking' || (trouble.until !== null && trouble.until <= Date.now()) : decide(verdict, e, auto) === 'block'; return await (sure ? actAlone : alarm)(e, entry, verdict, when, from, trouble); }
      if (verdict.bill) arrived(verdict.bill);
      if (!from.live) scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      if (isHome()) await within(6000, guardian()?.pass(label(e)));
      if (e.type === 'payment' && !from.live) pay(from, e.merchant, e.amount);
      log({ ...entry, state: verdict.trusted ? 'trusted' : verdict.bill ? 'expected' : 'ok' });
    } finally { busy = false; }
  }
  const waiting = [];
  async function seenInBank(m, from, trouble) {
    waiting.push([m, from, trouble]);
    if (waiting.length > 1) return;
    while (waiting.length) {
      const [x, acc, bad] = waiting[0];
      while (busy) await new Promise((ok) => setTimeout(ok, 300));
      await handle({ type: 'payment', merchant: x.merchant, text: x.merchant, amount: x.amount, hour: x.hour ?? new Date().getHours(), km: 0, recent: 0 }, { type: 'payment', key: x.merchant, text: x.merchant, amount: x.amount, icon: 'card', bank: acc.bank }, acc, x.hour !== null && x.hour < 6 && x.time, bad);
      waiting.shift();
    }
  }

  /* ---------- acting alone: first the card, then the message. Nothing covers the screen, the danger is over ---------- */
  async function actAlone(e, entry, verdict, when, from, trouble) {
    const login = e.type === 'login';
    const off = login || (from.live ? trouble.status === 'off' || (await answerCase(from, trouble.id, 'nobody')).off : (freeze(from.id, true), true));
    if (!off) { log({ ...entry, state: 'open' }); return alarm(e, entry, verdict, when, from, trouble, true); }
    const row = log({ ...entry, state: login ? 'stopped' : 'auto' });
    navigator.vibrate?.(120);
    if (isHome()) { guardian()?.mood(mood()); $('#g-said').textContent = ''; }
    chat().acted({ e, row, when, from, login, trouble, reasons: verdict.reasons, bank: BANKS[from.bank].name, shop: () => shop(e) });
  }

  /* ---------- the alarm: what is happening, was it you, what to do. Shown at once ---------- */
  function alarm(e, entry, verdict, when, from, trouble, failed) {
    return new Promise((done) => {
      const bank = BANKS[from.bank].name, login = e.type === 'login', kind = login ? 'login' : 'pay', amount = login ? '' : peso(e.amount);
      let clock_ = null;
      const finish = () => { clearInterval(clock_); dialog.close(); scrollTo({ top: 0, behavior: 'instant' }); attachHome(); paintHead(); paintTrust(); done(); };
      /** Left: what is happening. Right: what the person can do. */
      const say = (step, what, act) => {
        clearInterval(clock_);
        dialog.dataset.step = step;
        bodyBox.replaceChildren(h('div', { class: 'alarm__what' }, what), h('div', { class: 'alarm__do' }, act));
        const h1 = bodyBox.querySelector('h1');
        h1.id = 'alert-title'; h1.tabIndex = -1; h1.focus({ preventScroll: true });
        dialog.scrollTop = 0;
      };
      const allow = (state = 'ok') => { if (!login && !from.live) pay(from, e.merchant, e.amount); log({ ...entry, state }); finish(); };
      /** The thing itself: their own card, and on top the receipt or the phone that is the trouble. Still, and readable as text. */
      const evidence = (after = '') => h('div', { class: `proof${after && ` proof--${after}`}` }, h('div', { class: 'proof__card' }, face(from.id)),
        after ? h('span', { class: 'proof__tag' }, icon(after === 'still' ? 'i-cross' : 'i-tick'), t(`al.tag.${after}`))
          : login ? h('div', { class: 'proof__phone' }, icon('i-pin'), h('b', {}, e.city), h('span', {}, t('al.newPhone')))
            : h('div', { class: 'proof__slip' }, h('span', {}, shop(e)), h('b', {}, amount), when && h('span', {}, t('al.night', { time: when }))));
      const choice = (label, sub, ic, cls, onclick) => h('button', { class: `go ${cls}`, type: 'button', onclick }, icon(ic), h('span', {}, h('b', {}, label), h('small', {}, sub)));

      /** Turns the card off (or keeps the phone out). For a live card it is the bank's own page that says whether it worked. */
      const block = async (by) => {
        if (from.live) return (await answerCase(from, trouble.id, by)).off || turnOff(from); // "yes", then "wait, it wasn't me": that case is already closed
        if (!login) freeze(from.id, true);
        return true;
      };
      const ask = () => {
        navigator.vibrate?.([120, 60, 120]);
        const until = trouble ? trouble.until : auto ? Date.now() + WAIT : null, left = h('span');
        const tick = () => { const s = Math.max(0, Math.ceil((until - Date.now()) / 1000)); left.textContent = t(login ? 'al.timerLogin' : 'al.timer', { n: s }); if (!s) alone(); };
        say('ask', [
          h('h1', {}, t(`al.${from.live ? 'late' : kind}.title`, { n: amount })),
          evidence(),
          h('ul', { class: 'why' }, verdict.reasons.map((r) => h('li', {}, t(`why.${r.id}`, { n: r.n?.toLocaleString('en-US') })))),
          until ? h('p', { class: 'timer' }, icon('i-shield'), left) : h('p', {}, t(login ? 'al.waitLogin' : from.live ? 'al.late' : 'al.wait')),
          h('p', { class: 'demo' }, t(from.live ? 'al.demoLive' : 'g.demo'))], [
          h('h2', {}, t('al.title')),
          h('div', { class: 'duo' },
            choice(t('al.no'), t(login ? 'al.noLogin.sub' : 'al.no.sub', { bank }), 'i-cross', 'go--no', stop),
            choice(t(login ? 'al.yesLogin' : 'al.yes'), t(login ? 'al.yesLogin.sub' : from.live ? 'al.yesLate.sub' : 'al.yes.sub'), 'i-tick', 'go--yes', () => { if (trouble) answerCase(from, trouble.id, 'yes'); (login ? who : why)(); }))]);
        if (until) { tick(); clock_ = setInterval(tick, 1000); }
      };
      /** Nobody answered: Guardian does it, and the message waits in the chat until the person comes back. */
      const alone = () => { finish(); actAlone(e, entry, verdict, when, from, trouble); };
      const answer = (reason) => {
        if (reason === 'shopping') pass = { why: 'shopping', until: Date.now() + 3 * HOUR };
        if (reason === 'travel') pass = { why: 'travel', until: Date.now() + 7 * 24 * HOUR };
        told();
        allow();
      };
      const why = () => {
        const input = h('input', { id: 'al-say', type: 'text', maxlength: 160, autocomplete: 'off', placeholder: t('al.sayPh') }), oops = h('p', { class: 'notice', role: 'status', hidden: '' });
        say('why', [h('h1', {}, t('al.whyTitle')), h('button', { class: 'btn btn--glass', type: 'button', onclick: stop }, t('al.changed'))], [
          h('div', { class: 'picks' }, [['shopping', 'bag'], ['travel', 'pin'], ['family', 'person']].map(([k, ic]) => tile(ic, t(`al.${k}`), t(`al.${k}.sub`), () => answer(k)))),
          h('form', { class: 'sayit', onsubmit: (ev) => { ev.preventDefault(); const k = understand(input.value); if (k) answer(k); else { oops.hidden = false; oops.textContent = t('al.unclear'); input.focus(); } } },
            h('label', { for: 'al-say' }, t('al.say')), h('div', {}, input, h('button', { class: 'btn btn--lichen btn--icon', type: 'submit', 'aria-label': t('chat.send') }, icon('i-send'))), oops)]);
      };
      const who = () => {
        const input = h('input', { id: 'al-who', type: 'text', maxlength: 40, autocomplete: 'off', placeholder: t('al.whoPh') });
        say('why', [h('h1', {}, t('al.whoTitle')), h('p', { class: 'lead' }, t('al.whoSub', { city: e.city })), h('button', { class: 'btn btn--glass', type: 'button', onclick: stop }, t('al.dunno'))], [
          h('form', { class: 'sayit', onsubmit: (ev) => { ev.preventDefault(); const n = input.value.trim(); if (!n) return input.focus(); if (!habits.trusted.some((p) => p.name === n && p.city === e.city)) habits.trusted.push({ name: n, city: e.city }); entry.person = n; allow('trusted'); } },
            h('label', { for: 'al-who' }, t('al.whoLabel')), h('div', {}, input), go(t('al.whoGo'), 'i-tick', { type: 'submit' }))]);
      };
      const steps = (key) => h('ol', { class: 'steps' }, [1, 2, 3].map((n) => h('li', {}, t(`al.${key}.${n}`, { bank }))));
      const over = (step, key, fine) => say(step, [h('h1', {}, t(`al.${key}.done`, { bank })), evidence(step === 'late' ? 'still' : login ? 'blocked' : 'off')], [h('div', { class: 'paper' }, steps(key)), go(t('al.ok'), 'i-tick', { onclick: finish }), fine && h('p', { class: 'fine' }, t(fine))]);
      const stop = async () => {
        if (!from.live) { block(); log({ ...entry, state: 'stopped' }); return over('done', kind, 'al.real'); }
        // a real button in a real window: say what is true at each moment, and never claim it worked before the bank says so
        say('why', [h('h1', {}, t('al.live.doing')), h('p', { class: 'lead', role: 'status' }, t('al.live.doingSub', { bank }))], [h('p', { class: 'lead' }, t('al.pay.3'))]);
        const off = await block('no');
        log({ ...entry, state: off ? 'cardOff' : 'open' });
        over(off ? 'done' : 'late', off ? 'live' : 'fail', off ? 'al.demoLive' : null);
        if (!off) showWindow(from.bank);
      };

      dialog.style.setProperty('--lines', engrave('main', '#fff'));
      dialog.showModal();
      if (failed) { over('late', 'fail'); showWindow(from.bank); } else ask();
      guardian()?.attach(null); // nothing is drawn behind a warning
    });
  }
  dialog.addEventListener('cancel', (ev) => ev.preventDefault()); // Esc must not count as an answer

  reset.addEventListener('click', () => { if (asleep()?.why === 'window') showWindow(asleep().bank); else if (off().length) freeze('all', false); else { pass = null; paintHead(); } });
  onAccounts(paintHead);
  const all = () => { paintHead(); paintFeed(); paintTry(); paintTrust(); paintBills(); told(); };
  onLang(all); all();
  setTimeout(ordinary, 1400);
  /* ---------- spending that is expected ---------- */
  function keepBills() { save(BILLS, habits.bills.filter((b) => !b.shop)); paintBills(); told(); }
  function arrived(id) { const b = habits.bills.find((x) => x.id === id); if (b && !b.monthly && !b.shop) { habits.bills = habits.bills.filter((x) => x !== b); keepBills(); } }
  const add = (b, days) => { habits.bills = [...habits.bills.filter((x) => (b.shop ? x.shop !== b.shop : x.name !== b.name)), { ...b, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, until: Date.now() + days * 24 * HOUR }]; keepBills(); };
  function paintBills() {
    const list = habits.bills.filter((b) => b.until > Date.now());
    $('#g-bills').replaceChildren(...list.map((b) => h('li', {}, h('span', { class: 'mv__main' }, h('b', {}, b.shop ? b.label() : billName(b)), h('span', {}, [b.amount && t('bl.upto', { n: peso(b.amount) }), t(b.monthly ? 'bl.month' : b.shop ? 'bl.shop' : 'bl.once')].filter(Boolean).join(', '))),
      h('button', { class: 'btn btn--line btn--sm', type: 'button', 'aria-label': t('g.removeName', { name: b.shop ? b.label() : billName(b) }), onclick: () => { habits.bills = habits.bills.filter((x) => x !== b); keepBills(); } }, t('g.remove')))));
    $('#g-nobills').hidden = list.length > 0;
  }
  $('#g-addbill').addEventListener('click', () => chat().bill());

  /* ---------- night lock ---------- */
  let sleeping = [], wake = 0; // the practice cards turned off for the night; the helper looks after the real ones
  function bed(ids) { sleeping = ids; const w = new Date(); w.setHours(...night.to.split(':').map(Number), 0, 0); if (w <= Date.now()) w.setDate(w.getDate() + 1); wake = +w; }
  function nightWatch() {
    const id = nightOf(night);
    if (id && night.done !== id) {
      night.done = id; save(NIGHT, night);
      const ids = accounts().filter((a) => !a.live && !a.controls.frozen).map((a) => a.id);
      if (ids.length) { ids.forEach((x) => freeze(x, true)); bed(ids); chat().night(ids); }
    }
    if (sleeping.length && Date.now() >= wake) { const ids = sleeping.filter((x) => account(x)?.controls.frozen); sleeping = []; if (ids.length) chat().night(ids, true); }
  }
  const setting = (sel, key) => { const el = $(sel); if (key === 'on') el.checked = night.on; else el.value = night[key]; el.addEventListener('change', () => { if (key === 'on') night.on = el.checked; else if (el.value) night[key] = el.value; else el.value = night[key]; delete night.done; save(NIGHT, night); $('#night-hours').hidden = !night.on; told(); nightWatch(); }); };
  setting('#set-night', 'on'); setting('#night-from', 'from'); setting('#night-to', 'to'); $('#night-hours').hidden = !night.on;

  const autoSwitch = $('#set-auto');
  autoSwitch.checked = auto;
  autoSwitch.addEventListener('change', () => { auto = autoSwitch.checked; try { localStorage.setItem(AUTO, auto ? 'yes' : 'no'); } catch { /* storage blocked */ } told(); });

  /** What Guardian can do, for the conversation. Everything here happens because the person said so, except lock. */
  const each = async (ids, on) => (await Promise.all(ids.map((id) => { const a = account(id); if (!a) return true; if (a.live) return (on ? turnOn : turnOff)(a); freeze(id, !on); return true; }))).every(Boolean);
  const failOpen = async (ids, on) => { const ok = await each(ids, on); if (!ok) showWindow(account(ids[0])?.bank); return ok; };
  const guard = {
    cards: accounts, bankName: (id) => BANKS[id].name, bankOf: (id) => BANKS[account(id)?.bank || id.split('-')[0]].name,
    lock: (ids) => failOpen(ids, false), unlock: (ids) => { sleeping = sleeping.filter((x) => !ids.includes(x)); return failOpen(ids, true); },
    sleep: async (ids) => { const ok = await failOpen(ids, false); if (ok) bed(ids); return ok; },
    async mine(c) {
      add({ shop: c.e.merchant, label: c.shop, words: [], amount: c.e.amount, monthly: false }, 7);
      c.row.state = 'mine'; paintFeed();
      if (!c.from.live) { freeze(c.from.id, false); return true; }
      const { on } = await answerCase(c.from, c.trouble.id, 'yes'); if (!on) showWindow(c.from.bank); return on;
    },
    async notMine(c) { c.row.state = 'stopped'; paintFeed(); if (c.from.live) return answerCase(c.from, c.trouble.id, 'no'); if (!c.login) freeze(c.from.id, true); },
    trust(c, who) { if (!habits.trusted.some((p) => p.name === who && p.city === c.e.city)) habits.trusted.push({ name: who, city: c.e.city }); c.row.person = who; c.row.state = 'trusted'; paintFeed(); paintTrust(); },
    expect: (b) => add(b, b.monthly ? 366 : 45),
    /** Returns how to say until when, in the language of the moment. */
    relax(why) { pass = { why, until: Date.now() + (why === 'travel' ? 7 * 24 : 3) * HOUR }; const { until } = pass; told(); paintHead(); return () => (why === 'travel' ? new Intl.DateTimeFormat(getLang() === 'es' ? 'es-MX' : 'en', { weekday: 'long' }).format(until) : clock(until)); },
    facts: () => [
      `Their cards: ${accounts().map((a) => `${BANKS[a.bank].name} (id ${a.bank}) is ${a.controls.frozen ? 'OFF' : 'on'}${a.live ? '' : ', practice account'}`).join('; ') || 'none'}.`,
      `Acting without asking is ${auto ? 'on' : 'off'}. Night lock is ${night.on ? `on, ${night.from} to ${night.to}` : 'off'}.`,
      habits.bills.length ? `Spending they told you to expect: ${habits.bills.filter((b) => !b.shop).map((b) => `${b.name}${b.amount ? ` $${b.amount}` : ''}`).join(', ') || 'one shop they confirmed'}.` : 'They have not told you about any spending to expect.'],
  };
  setInterval(nightWatch, 20e3); setTimeout(nightWatch, 800);
  told(); watch(seenInBank, (c, a) => { if (!a.controls.frozen) return; const still = nightOf(night); if (still) bed([...new Set([...sleeping, a.id])]); chat().night([a.id], !still); });
  return { mood, shown: paintHead, guard };
}
