// The part that never sleeps: looks at one bank every few seconds and decides by itself, whether or not the Guardian page is open.
// Same judgement as the app (public/app/guard.js). It can turn a card off alone; a card goes on again only when the person says so.
import { assess, decide, nightOf, WAIT } from '../public/app/guard.js';

const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const words = (list, n, len) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, n).map((x) => x.slice(0, len)) : []);
/** Only plain word patterns get in, so what the page sends can never be a slow or broken search. */
const bill = (b) => b && Number.isFinite(b.until) && { id: String(b.id).slice(0, 40), shop: typeof b.shop === 'string' ? b.shop.slice(0, 60) : undefined, words: words(b.words, 12, 30).filter((w) => /^[a-z0-9]+(\\w\*|s\?)?$/.test(w)), amount: Number.isFinite(b.amount) ? b.amount : null, monthly: b.monthly === true, until: b.until };

export function startWatch(guardian, { wait = WAIT, every = 2500, now = Date.now, onAct = () => {} } = {}) {
  const cases = new Map(), used = new Set(), told = { auto: true, pass: null, bills: [], night: null };
  let last = { inside: false, cards: [], moves: [] }, seen = null, times = [], habits = null, timer = null, ended = false, sleptOn = null;

  /** Turns the card off once, however many ask at the same time. A failed try may be repeated. */
  function act(c) {
    if (!c.acting) c.tries = (c.tries ?? 0) + 1;
    return (c.acting ??= (c.last4 ? guardian.off(c.last4) : Promise.resolve(false)).catch(() => false).then((off) => { const first = c.status !== 'failed'; c.status = off ? 'off' : 'failed'; if (!off) c.acting = null; if (off || first) onAct(c); return off; }));
  }
  async function look() {
    const s = last = await guardian.state();
    if (!s.inside) return; // signed out: nothing can be read or pressed until the person comes back
    for (const c of cases.values()) if (c.status === 'off' && s.cards.find((x) => x.last4 === c.last4)?.on === true) cases.delete(c.id); // the person turned it on in the bank: that is an answer
    // what was already there on arrival is history: it teaches what is normal, it is not news
    if (!seen) { seen = new Set(); habits = { usual: Math.max(200, middle(s.moves.map((m) => m.amount)) || 0), merchants: s.moves.map((m) => m.merchant), devices: [], trusted: [] }; s.moves.forEach((m) => seen.add(m.id)); }
    for (const m of s.moves.filter((x) => !seen.has(x.id)).reverse()) {
      seen.add(m.id); times = [...times.filter((x) => now() - x < 6e5), now()];
      const event = { type: 'payment', merchant: m.merchant, amount: m.amount, hour: m.hour ?? new Date(now()).getHours(), km: 0, recent: times.length }; // no hour on the page: it was seen as it arrived
      const verdict = assess(event, { ...habits, bills: told.bills.filter((b) => !used.has(b.id)) }, told.pass, now()), what = decide(verdict, event, told.auto);
      if (verdict.bill && !told.bills.find((b) => b.id === verdict.bill).monthly && !told.bills.find((b) => b.id === verdict.bill).shop) used.add(verdict.bill);
      if (what !== 'pass') cases.set(m.id, { id: m.id, move: m, last4: m.last4, reasons: verdict.reasons, status: 'asking', until: told.auto ? now() + (what === 'block' ? 0 : wait) : null });
    }
    const night = nightOf(told.night, new Date(now()));
    if (night && night !== sleptOn) {
      sleptOn = night; // once a night: if the person turns a card on at 2 a.m., it stays on
      for (const c of s.cards.filter((x) => x.on)) cases.set(`night|${night}|${c.last4}`, { id: `night|${night}|${c.last4}`, night, last4: c.last4, reasons: [], status: 'asking', until: 0 });
    }
    const due = [...cases.values()].filter((c) => c.status !== 'off' && (c.tries ?? 0) < 5 && c.until !== null && c.until <= now()); // sure, bedtime, or nobody answered
    await Promise.all(due.map(act));
    if (due.length) await refresh();
  }
  async function refresh() { const after = await guardian.state(); if (after.inside) last = after; }
  (async function loop() { await look().catch(() => {}); if (!ended) timer = setTimeout(loop, every); })();

  return {
    look, refresh,
    state: () => ({ ...last, cases: [...cases.values()].map(({ acting, tries, ...c }) => c) }),
    /** What the person chose in the app: whether Guardian may act alone, "I'm shopping", spending they expect, night lock. */
    tell({ auto, pass, bills, night }) {
      told.auto = auto !== false;
      told.pass = pass && ['shopping', 'travel'].includes(pass.why) && Number.isFinite(pass.until) ? { why: pass.why, until: pass.until } : null;
      told.bills = Array.isArray(bills) ? bills.slice(0, 50).map(bill).filter(Boolean) : [];
      told.night = night && typeof night === 'object' ? { on: night.on === true, from: String(night.from), to: String(night.to) } : null;
      for (const c of cases.values()) if (c.status !== 'off') c.until = told.auto || c.night ? c.until ?? now() + wait : null;
    },
    /** by: 'yes' it was them, so a card Guardian turned off goes on again; 'no' it was not; 'nobody' time ran out. Resolves to { off, on }. */
    async answer(id, by) {
      const c = cases.get(id);
      if (!c) return { off: false, on: false };
      if (by === 'yes') { cases.delete(id); const on = c.status !== 'off' || (await guardian.on(c.last4).catch(() => false)); return { off: !on, on }; }
      const off = c.status === 'off' || (await act(c));
      if (by === 'no' && off) cases.delete(id);
      return { off, on: false };
    },
    stop() { ended = true; clearTimeout(timer); },
  };
}
