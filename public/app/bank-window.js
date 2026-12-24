// Talks to the Guardian helper: a program on this same computer that keeps the person's own bank windows open (see helper/).
// It exists only when the helper opened this page and handed over a key. No password ever passes through here.
import { BANKS, account, accounts, addLive, liveId, changed, onCloseLive, onFreezeLive } from './accounts.js';

const URL_ = 'http://127.0.0.1:8791', KEY = 'opvora-helper';
let key = null, can = [];
try {
  const given = location.hash.match(/^#helper=([\w-]{20,})$/)?.[1];
  if (given) { sessionStorage.setItem(KEY, given); history.replaceState(null, '', '#/home'); }
  key = sessionStorage.getItem(KEY);
} catch { /* storage blocked: the app works without the helper */ }

const call = async (path, body) => {
  const res = await fetch(URL_ + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(25e3) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
};
const known = new Map(); // bank -> movements already seen
const mark = (a, frozen) => { if (a && a.controls.frozen !== frozen) { a.controls.frozen = frozen; changed(); } };
/** Presses the bank's own button. True only when the bank's page then says the card is that way. `on` is asked only when the person said so. */
async function turn(a, on) {
  try { const r = await call(on ? '/on' : '/off', { bank: a.bank, last4: a.last4 }), ok = r[on ? 'on' : 'off'] === true; if (ok) mark(a, !on); return ok; } catch { return false; }
}
export const turnOff = (a) => turn(a, false);
export const turnOn = (a) => turn(a, true);
export const showWindow = (bank) => call('/show', { bank }).catch(() => {});
onFreezeLive(async (a, off) => { if (!(await turn(a, !off))) showWindow(a.bank); });

const closing = new Set();
onCloseLive(async (bank) => { closing.add(bank); await call('/close', { bank }).catch(() => {}); known.delete(bank); setTimeout(() => closing.delete(bank), 3000); }); // an answer already on its way must not bring it back

/** The banks the helper can open, [] without it. */
export const openable = () => can;
export const openBank = (bank) => call('/open', { bank }).catch(() => {});
/** The first bank that can't be seen right now: { bank, why: 'window' (it signed the person out) | 'closed' (no helper) }, or null. */
export const asleep = () => { const a = accounts().find((x) => x.asleep); return a ? { bank: a.bank, why: a.asleep } : null; };

/** The helper decides by itself, so it has to know what the person told Guardian here. */
export const tellHelper = (told) => { if (key) call('/told', told).catch(() => {}); };
/** by: 'yes', 'no' or 'nobody' (time ran out). Resolves to { off, on }, true only when the bank says so. */
export async function answerCase(a, id, by) {
  try { const r = await call('/answer', { bank: a.bank, id, by }); if (r.off || r.on) mark(a, r.off); return r; } catch { return { off: false, on: false }; }
}

/** Looks at the helper every few seconds. `onMove(move, account, trouble)`: `trouble` is there when the helper found it strange, even if that was hours ago. `onNight(case, account)`: it turned the card off at bedtime. */
export function watch(onMove, onNight) {
  if (!key) return;
  const shown = new Set();
  const look = async () => {
    let s = null;
    try { s = await call('/state'); can = s.can; } catch { /* helper closed */ }
    for (const a of accounts().filter((x) => x.live)) { const why = !s ? 'closed' : s.banks.find((b) => b.bank.id === a.bank)?.inside ? null : 'window'; if ((a.asleep || null) !== why) { a.asleep = why; changed(); } }
    for (const b of s?.banks || []) if (BANKS[b.bank.id] && !closing.has(b.bank.id)) one(b);
  };
  function one({ bank: { id: bank }, inside, cards, moves, cases }) {
    if (inside) for (const c of cards) {
      const a = account(liveId(bank, c.last4)), frozen = c.on === false;
      if (!a) addLive(bank, c);
      else if (a.balance !== c.balance || a.controls.frozen !== frozen) { a.balance = c.balance; a.controls.frozen = frozen; changed(); }
    }
    const of = (last4) => account(liveId(bank, last4)) || accounts().find((a) => a.live && a.bank === bank);
    const seen = known.get(bank), news = inside && seen ? moves.filter((m) => !seen.has(m.id)).reverse() : [];
    if (inside) known.set(bank, new Set([...(seen || []), ...moves.map((m) => m.id)]));
    for (const c of cases) { const k = `${bank}|${c.id}`, a = of(c.last4); if (shown.has(k) || !a || (c.night && c.status === 'asking')) continue; shown.add(k); if (c.night) onNight(c, a); else onMove(c.move, a, c); }
    for (const m of news) if (!shown.has(`${bank}|${m.id}`) && of(m.last4)) onMove(m, of(m.last4));
  }
  (async function loop() { await look(); setTimeout(loop, 2500); })();
}
