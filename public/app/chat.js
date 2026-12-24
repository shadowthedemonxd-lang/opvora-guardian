// The conversation with Guardian. It writes here when it turned a card off, and the person answers in their own words or with a button.
// What touches a card is decided by talk.js from the person's words; the AI answers everything else and may only add a lock (marks()).
import { read, readBills, marks, hideNumbers } from './talk.js';
import { peso, face } from './wallet.js';
import { t, getLang, onLang } from '../i18n.js';
import { $, h, icon, streamChat, md } from '../shared.js';

const listOf = (xs) => new Intl.ListFormat(getLang() === 'es' ? 'es-MX' : 'en', { type: 'conjunction' }).format(xs);
export const billName = (b) => (b.shop ? b.label() : b.known ? t(`bill.${b.name}`) : b.name[0].toUpperCase() + b.name.slice(1));
const billText = (b) => (b.amount ? `${billName(b)} (${peso(b.amount)})` : billName(b));

/** guard: what Guardian can do (home.js). checks(): what the AI may know about this browser's own link checks. */
export function startChat({ guard, checks, go }) {
  const view = document.querySelector('[data-view="chat"]'), log = $('#asst-log'), form = $('#asst-form'), input = $('#asst-input'), sendBtn = $('#asst-send'), start = $('#asst-suggest'), notice = $('#told'), badge = $('#chat-new');
  let thread = [], busy = false, asking = null, open = null, unread = 0; // open: the case still waiting for "was this you?"
  const here = () => !view.hidden;

  /* ---------- paint ---------- */
  const say = (m) => (typeof m.say === 'function' ? m.say() : m.say); // Guardian's own lines are written again when the language changes
  const strangeThing = (c) => h('div', { class: `proof proof--off proof--chat` }, h('div', { class: 'proof__card' }, face(c.from.id)), !c.login && h('div', { class: 'proof__slip' }, h('span', {}, c.shop()), h('b', {}, peso(c.e.amount)), c.when && h('span', {}, t('al.night', { time: c.when }))));
  function row(m) {
    if (m.me) return h('div', { class: 'row row--user' }, h('div', { class: 'msg msg--user' }, say(m)));
    const body = m.wait ? h('span', { class: 'typing', 'aria-label': t('chat.typing') }, h('i'), h('i'), h('i')) : m.ai ? h('div') : h('p', {}, say(m));
    if (m.ai && !m.wait) body.innerHTML = md(say(m)); // md escapes everything first
    return h('div', { class: 'row row--ai' }, h('span', { class: 'chat__avatar', 'aria-hidden': 'true' }, icon('i-logo')),
      h('div', { class: 'turn' },
        h('div', { class: `msg msg--ai${m.bad ? ' msg--err' : ''}` }, body,
          m.about && strangeThing(m.about),
          m.points && h('ul', { class: 'msg__why' }, m.points().map((x) => h('li', {}, x))),
          m.steps && h('ol', {}, m.steps().map((x) => h('li', {}, x)))),
        m.picks?.length > 0 && h('div', { class: 'picksay' }, m.picks.map((p) => h('button', { type: 'button', class: p.main ? 'is-main' : '', onclick: () => pick(m, p) }, p.label())))));
  }
  function paint() {
    log.replaceChildren(...thread.map(row));
    start.hidden = thread.length > 1;
    log.scrollTop = log.scrollHeight;
  }
  function add(m) {
    thread.push(m); if (thread.length > 60) thread.splice(1, 1);
    if (!m.me && !m.quiet && !here()) { unread++; paintBadge(); }
    log.append(row(m)); start.hidden = true; log.scrollTop = log.scrollHeight;
    return m;
  }
  const mine = (x) => add({ me: true, say: x });
  const g = (key, vars = () => ({}), more = {}) => add({ say: () => t(key, vars()), ...more });
  const btn = (key, act, main) => ({ label: () => t(key), act, main });
  function pick(m, p) { m.picks = null; mine(p.label); paint(); p.act(); }
  /** An older question that no longer makes sense loses its buttons. */
  const settle = (c) => { thread.forEach((m) => { if (m.about === c || m.of === c) m.picks = null; }); paint(); };
  function paintBadge() { badge.hidden = !unread; badge.textContent = unread; badge.setAttribute('aria-label', t('c.new', { n: unread })); }

  /* ---------- the notice on top of whatever the person is looking at ---------- */
  let noticeSays = null;
  function tell(title, sub) {
    if (here()) return;
    noticeSays = [title, sub];
    paintNotice(); notice.hidden = false;
  }
  const paintNotice = () => { if (noticeSays) { $('#told-title').textContent = noticeSays[0](); $('#told-sub').textContent = noticeSays[1](); } };
  $('#told-close').addEventListener('click', () => { notice.hidden = true; });

  /* ---------- Guardian writes first ---------- */
  /** It already acted. c comes from home.js. */
  function acted(c) {
    open = c; asking = 'mine';
    const vars = () => ({ bank: c.bank, n: c.login ? '' : peso(c.e.amount), city: c.e.city || '' }), key = c.login ? 'c.acted.login' : c.from.live ? 'c.acted.live' : 'c.acted.pay';
    g(key, vars, { about: c, points: () => c.reasons.map((r) => t(`why.${r.id}`, { n: r.n?.toLocaleString('en-US') })), picks: [btn(c.login ? 'al.yesLogin' : 'c.me', () => itWasMe(c), true), btn('al.notMe', () => notMe(c))] });
    tell(() => t(c.login ? 'al.acted.login' : 'al.acted.pay', vars()), () => t('c.open'));
  }
  async function itWasMe(c) {
    if (open === c) { open = null; asking = null; }
    settle(c);
    if (c.login) { asking = 'name'; open = c; return g('c.name'); }
    const on = await guard.mine(c);
    g(on ? (c.from.live ? 'c.on.live' : 'c.on') : 'c.failOn', () => ({ bank: c.bank, shop: c.shop() }));
    more();
  }
  async function notMe(c) {
    if (open === c) { open = null; asking = null; }
    settle(c);
    await guard.notMine(c);
    g(c.login ? 'c.not.login' : 'c.not', () => ({ bank: c.bank }), { steps: () => (c.login ? ['al.login.2', 'al.login.3'] : c.from.live ? ['al.live.2', 'al.pay.3'] : ['c.not.1', 'al.pay.3']).map((k) => t(k, { bank: c.bank })) });
  }
  /** So it doesn't stop them again five minutes later. */
  function more() {
    g('c.more', undefined, { picks: [btn('c.more.shop', () => relax('shopping')), btn('c.more.bill', askBill), btn('c.more.trip', () => relax('travel')), btn('c.more.none', () => g('c.fine'))] });
  }
  function relax(why) { const until = guard.relax(why); asking = null; g(`c.${why}`, () => ({ time: until() })); }
  function askBill() { asking = 'bill'; g('c.bill.ask'); }
  function bills(list) { asking = null; list.forEach((b) => guard.expect(b)); g(list.some((b) => b.monthly) ? 'c.bill.month' : 'c.bill.ok', () => ({ list: listOf(list.map(billText)) }), { picks: [btn('c.bill.more', askBill), btn('c.more.none', () => g('c.fine'))] }); }

  const nameOf = (ids) => listOf([...new Set(ids.map((id) => guard.bankOf(id)))]);
  async function lock(ids, key) {
    const names = nameOf(ids), done = await guard.lock(ids);
    g(done ? key || (ids.length > 1 ? 'c.locks' : 'c.lock') : 'c.failOff', () => ({ bank: names, n: ids.length }), done ? { picks: [btn(ids.length > 1 ? 'w.allOn' : 'g.cardOn', () => unlock(ids))] } : {});
  }
  async function unlock(ids) {
    const names = nameOf(ids), done = await guard.unlock(ids);
    g(done ? (ids.length > 1 ? 'c.ons' : 'c.onPlain') : 'c.failOn', () => ({ bank: names }));
  }
  /** At bedtime, or when asked. ids: the cards that were turned off. */
  let bedtime = null; // the message about tonight, so more cards join it instead of writing another
  function night(ids, morning) {
    if (bedtime && bedtime.morning === !!morning && bedtime.m.picks && thread.at(-1) === bedtime.m) { ids = [...new Set([...bedtime.ids, ...ids])]; thread.pop(); if (!here()) unread--; paint(); }
    const vars = () => ({ n: ids.length });
    const m = g(morning ? 'c.morning' : ids.length === 1 ? 'c.night.one' : 'c.night', vars, { picks: [btn(ids.length > 1 ? 'w.allOn' : 'g.cardOn', () => unlock(ids), morning), ...(morning ? [btn('c.later', () => g('c.fine'))] : [])] });
    bedtime = { m, ids, morning: !!morning }; paintBadge();
    tell(() => t(morning ? 'c.morning.title' : 'c.night.title'), () => t(morning ? 'c.morning.sub' : 'c.night.sub'));
  }
  async function goodNight() { const ids = guard.cards().filter((a) => !a.controls.frozen).map((a) => a.id); if (!ids.length) return g('c.night.already'); if (await guard.sleep(ids)) night(ids); else g('c.failOff', () => ({ bank: nameOf(ids) })); }

  /* ---------- the person writes ---------- */
  async function hear(text) {
    text = text.trim();
    if (!text || busy) return;
    input.value = ''; grow(); mine(text);
    const all = guard.cards(), banks = [...new Map(all.map((a) => [a.bank, { id: a.bank, name: guard.bankOf(a.id) }])).values()];
    if (asking === 'name' && open && text.length < 40 && !text.includes('?')) { const c = open; open = null; asking = null; guard.trust(c, text); return g('c.trust', () => ({ name: text, city: c.e.city })); }
    const it = read(text, { asking, banks }), off = all.filter((a) => a.controls.frozen), on = all.filter((a) => !a.controls.frozen);
    if (it) {
      const of = (list) => (it.bank ? list.filter((a) => a.bank === it.bank) : list);
      switch (it.do) {
        case 'coached': return g('c.coached', undefined, { of: open, picks: [btn('c.coached.no', () => (open ? itWasMe(open) : off.length ? unlock(off.map((a) => a.id)) : g('c.allOn'))), btn('c.coached.keep', () => g('c.keep'), true)] });
        case 'mine': if (open) return itWasMe(open); break;
        case 'notmine': if (open) return notMe(open); return on.length ? which(on, 'lock') : g('c.keep');
        case 'unlock': {
          if (open && !open.login && (!it.bank || it.bank === open.from.bank)) return itWasMe(open);
          const list = of(off); if (!list.length) return g('c.allOn');
          return list.length === 1 || it.all ? unlock(list.map((a) => a.id)) : which(list, 'unlock');
        }
        case 'lock': { const list = of(on); if (!list.length) return g('c.allOff'); return list.length === 1 || it.all ? lock(list.map((a) => a.id)) : which(list, 'lock'); }
        case 'night': return goodNight();
        case 'bills': return bills(it.bills);
        case 'shopping': case 'travel': return relax(it.do);
      }
    }
    if (asking === 'bill') { if (/\b(no|nothing|nada|none|ninguno)\b/i.test(text)) { asking = null; return g('c.fine'); } if (text.length < 60 && !text.includes('?')) return g('c.bill.what'); }
    return talk();
  }
  function which(list, what) {
    const act = what === 'lock' ? lock : unlock;
    g(what === 'lock' ? 'c.which.lock' : 'c.which.unlock', undefined, { picks: [...list.map((a) => ({ label: () => `${guard.bankOf(a.id)} •••• ${a.last4}`, act: () => act([a.id]) })), { label: () => t('c.all'), act: () => act(list.map((a) => a.id)), main: what === 'lock' }] });
  }

  /* ---------- conversation, with the AI ---------- */
  function context() {
    const lines = [getLang() === 'es' ? 'The person reads the app in Spanish: answer in Mexican Spanish unless they write in another language.' : 'The person reads the app in English.', ...guard.facts()];
    if (open) lines.push(open.login ? `Waiting for an answer: is the phone from ${open.e.city} theirs?` : `Waiting for an answer: was the ${peso(open.e.amount)} charge on their ${open.bank} card theirs? You turned that card off.`);
    return [...lines, ...checks()].join('\n');
  }
  async function talk() {
    busy = true; sendBtn.disabled = true; log.setAttribute('aria-busy', 'true');
    const past = thread.filter((m) => !m.wait && !m.bad).slice(-10).map((m) => ({ role: m.me ? 'user' : 'assistant', content: hideNumbers(say(m)) }));
    const m = add({ ai: true, wait: true, say: '' }), banks = guard.cards().map((a) => ({ id: a.bank, name: guard.bankOf(a.id) }));
    let bubble = log.lastChild;
    const show = () => { const next = row(m); bubble.replaceWith(next); bubble = next; log.scrollTop = log.scrollHeight; };
    try {
      const answer = await streamChat(past, context(), (sofar) => { const said = marks(sofar, banks).text; if (said) { m.wait = false; m.say = said; show(); } }, { guardian: true });
      const said = marks(answer, banks), offer = said.offer.filter((o) => o.do !== 'unlock' || guard.cards().some((a) => a.bank === o.bank && a.controls.frozen)).slice(0, 2);
      m.wait = false; m.say = said.text || t('c.ai.ok');
      if (offer.length) m.picks = offer.map((o) => (o.do === 'unlock' ? { label: () => t('c.do.unlock', { bank: guard.bankName(o.bank) }), act: () => unlock(guard.cards().filter((a) => a.bank === o.bank && a.controls.frozen).map((a) => a.id)) } : o.do === 'night' ? btn('c.do.night', goodNight) : { label: () => t('c.do.bill', { list: listOf(o.bills.map(billText)) }), act: () => bills(o.bills) }));
      show();
      const ids = said.lock ? guard.cards().filter((a) => a.bank === said.lock && !a.controls.frozen).map((a) => a.id) : [];
      if (ids.length) await lock(ids, 'c.ai.lock');
    } catch (err) { m.wait = false; m.bad = true; m.say = err.message; show(); }
    finally { log.removeAttribute('aria-busy'); busy = false; sendBtn.disabled = false; }
  }

  /* ---------- the box ---------- */
  function grow() { input.style.height = 'auto'; if (here()) input.style.height = `${input.scrollHeight + 4}px`; }
  form.addEventListener('submit', (e) => { e.preventDefault(); hear(input.value); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); hear(input.value); } });
  input.addEventListener('input', grow);
  start.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) hear(b.textContent); });
  function reset() { if (busy) return; thread = [{ say: () => t('c.hi'), quiet: true }]; if (open) { const c = open; paint(); acted(c); } else { asking = null; paint(); } }
  $('#asst-clear').addEventListener('click', () => { reset(); input.focus(); });
  onLang(() => { paint(); paintNotice(); paintBadge(); });
  reset(); paintBadge();
  return {
    acted, night,
    shown() { unread = 0; paintBadge(); notice.hidden = true; grow(); log.scrollTop = log.scrollHeight; },
    /** From other screens: opens the chat and asks. */
    ask(text) { go('#/chat'); hear(text); },
    bill() { go('#/chat'); askBill(); },
  };
}
