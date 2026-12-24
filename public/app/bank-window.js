// Talks to the Guardian helper: a program on this same computer that keeps the person's own bank window open (see helper/).
// It exists only when the helper opened this page and handed over a key. No password ever passes through here.
import { BANKS, account, addLive, changed, onFreezeLive } from './accounts.js';

const URL_ = 'http://127.0.0.1:8791', KEY = 'opvora-helper';
let key = null;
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
/** Presses "turn card off" in the bank's window. True only when the bank's own page then says the card is off. */
export async function turnOff(a) {
  try { const r = await call('/off', { last4: a.last4 }); if (r.off) { a.controls.frozen = true; changed(); } return r.off === true; } catch { return false; }
}
export const showWindow = () => call('/show', {}).catch(() => {});
onFreezeLive((a, off) => { if (off) turnOff(a); else showWindow(); }); // turning a card back on is only ever done by the person, in the bank

/** Why the bank can't be seen right now: 'window' (it signed the person out), 'closed' (no helper), or null. */
export const asleep = () => account('practica')?.asleep || null;

/** The helper decides by itself, so it has to know what the person told Guardian here. */
export const tellHelper = (told) => { if (key) call('/told', told).catch(() => {}); };
/** by: 'yes', 'no' or 'nobody' (time ran out). True only when the bank says the card is off. */
export async function answerCase(id, by) {
  try {
    const { off } = await call('/answer', { id, by }), a = account('practica');
    if (off && a && !a.controls.frozen) { a.controls.frozen = true; changed(); }
    return off === true;
  } catch { return false; }
}

/** Looks at the helper every few seconds. `onMove(move, account, trouble)`: `trouble` is there when the helper found it strange, even if that was hours ago. */
export function watch(onMove) {
  if (!key) return;
  let seen = null;
  const shown = new Set();
  const look = async () => {
    let s = null;
    try { s = await call('/state'); } catch { /* helper closed */ }
    const a = account('practica');
    if (!s?.inside) { const why = s ? 'window' : 'closed'; if (a && a.asleep !== why) { a.asleep = why; changed(); } if (!s?.cases?.length || !a) return; }
    else {
      const c = s.cards[0];
      if (!c || !BANKS[s.bank.id]) return;
      if (!a) addLive(s.bank.id, c);
      else if (a.asleep || a.balance !== c.balance || a.controls.frozen !== !c.on) { a.asleep = null; a.balance = c.balance; a.controls.frozen = !c.on; changed(); }
    }
    const acc = account('practica'), news = s.moves.filter((m) => seen && !seen.has(m.id)).reverse();
    seen = new Set([...(seen || []), ...s.moves.map((m) => m.id)]);
    for (const c of s.cases) if (!shown.has(c.id)) { shown.add(c.id); onMove(c.move, acc, c); }
    for (const m of news) if (!shown.has(m.id)) onMove(m, acc);
  };
  (async function loop() { await look(); setTimeout(loop, 2500); })();
}
