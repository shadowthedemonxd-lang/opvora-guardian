// The part that never sleeps: looks at the bank window every few seconds and decides by itself, whether or not the Guardian page is open.
// Same judgement as the app (public/app/guard.js). It can turn a card off alone; turning one on is never its decision.
import { assess, decide, WAIT } from '../public/app/guard.js';

const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

export function startWatch(guardian, { wait = WAIT, every = 2500, now = Date.now } = {}) {
  const cases = new Map(), told = { auto: true, pass: null, shops: [] };
  let last = { inside: false, cards: [], moves: [] }, seen = null, times = [], habits = null, timer = null, ended = false;

  /** Turns the card off once, however many ask at the same time. A failed try may be repeated. */
  function act(c) {
    if (!c.acting) c.tries = (c.tries ?? 0) + 1;
    return (c.acting ??= guardian.off(c.last4).catch(() => false).then((off) => { c.status = off ? 'off' : 'failed'; if (!off) c.acting = null; return off; }));
  }
  async function look() {
    const s = last = await guardian.state();
    if (s.inside) {
      // what was already there on arrival is history: it teaches what is normal, it is not news
      if (!seen) { seen = new Set(); habits = { usual: Math.max(200, middle(s.moves.map((m) => m.amount)) || 0), merchants: s.moves.map((m) => m.merchant), devices: [], trusted: [] }; s.moves.forEach((m) => seen.add(m.id)); }
      for (const m of s.moves.filter((x) => !seen.has(x.id)).reverse()) {
        seen.add(m.id); times = [...times.filter((x) => now() - x < 6e5), now()];
        const event = { type: 'payment', merchant: m.merchant, amount: m.amount, hour: m.hour, km: 0, recent: times.length };
        const verdict = assess(event, { ...habits, merchants: [...habits.merchants, ...told.shops] }, told.pass, now()), what = decide(verdict, event, told.auto);
        if (what === 'pass') continue;
        const c = { id: m.id, move: m, last4: m.last4, reasons: verdict.reasons, status: 'asking', until: told.auto ? now() + (what === 'block' ? 0 : wait) : null };
        cases.set(c.id, c);
      }
    }
    if (!s.inside) return; // signed out: nothing can be pressed until the person comes back
    await Promise.all([...cases.values()].filter((c) => c.status !== 'off' && (c.tries ?? 0) < 5 && c.until !== null && c.until <= now()).map(act)) // sure, or nobody answered
      .then(async (tried) => { if (tried.length) { const after = await guardian.state(); if (after.inside) last = { ...last, cards: after.cards }; } }); // show the card as it is now
  }
  (async function loop() { await look().catch(() => {}); if (!ended) timer = setTimeout(loop, every); })();

  return {
    look,
    state: () => ({ ...last, cases: [...cases.values()].map(({ acting, tries, ...c }) => c) }),
    /** What the person chose in the app: whether Guardian may act alone, "I'm shopping", shops they know. */
    tell({ auto, pass, shops }) {
      told.auto = auto !== false;
      told.pass = pass && ['shopping', 'travel'].includes(pass.why) && Number.isFinite(pass.until) ? { why: pass.why, until: pass.until } : null;
      told.shops = Array.isArray(shops) ? shops.filter((x) => typeof x === 'string').slice(0, 50) : [];
      for (const c of cases.values()) if (c.status !== 'off') c.until = told.auto ? c.until ?? now() + wait : null;
    },
    /** by: 'yes' it was them (nothing is touched), 'no' it was not, 'nobody' time ran out. Resolves to whether the card is off. */
    async answer(id, by) {
      const c = cases.get(id);
      if (!c) return false;
      if (by === 'yes') { cases.delete(id); return c.status === 'off'; }
      const off = await act(c);
      if (by === 'no' && off) cases.delete(id);
      return off;
    },
    stop() { ended = true; clearTimeout(timer); },
  };
}
