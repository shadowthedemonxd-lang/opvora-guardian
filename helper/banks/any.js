// The general reader: finds cards, movements and the on/off button on a bank page nobody has written a recipe for, by the words a person would look for.
// It prefers to say "I don't know" over guessing: no clear card, or more than one possible button, means nothing is pressed.
import { onBank } from '../rules.js';

/** Runs inside the bank's page. what = null reads it; { last4, on } returns the one button that turns that card on or off, or null. */
function look(what) {
  const text = (e) => (e.innerText || '').replace(/\s+/g, ' ').trim(), name = (e) => (e.getAttribute('aria-label') || text(e)).replace(/\s+/g, ' ').trim();
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const TURNS_OFF = /^(apagar|apagado temporal|bloqueo temporal|bloquear temporalmente|congelar|turn off|freeze)\b/i, TURNS_ON = /^(prender|encender|reactivar|descongelar|quitar bloqueo temporal|desbloquear temporal|turn on|unfreeze)\b/i;
  const numbers = (s) => [...new Set([...s.matchAll(/(?:[•·●*]{2,}|\b[xX]{2,}|terminaci[oó]n|termina(?:da)? en)[\s-]*(\d{4})(?!\d)/gi)].map((m) => m[1]))];
  const controls = [...document.querySelectorAll('button,[role=button],[role=switch],a')].filter(seen);
  /** The biggest box around an element that still talks about one card only. */
  const boxOf = (el) => { let best = null; for (let e = el, i = 0; e && e !== document.body && i < 10; e = e.parentElement, i++) { const n = numbers(`${text(e)} ${[...e.querySelectorAll('[aria-label]')].map(name).join(' ')} ${name(e)}`); if (n.length > 1) break; if (n.length === 1) best = { el: e, last4: n[0] }; } return best; };
  const turners = controls.map((el) => ({ el, on: TURNS_ON.test(name(el)) || (TURNS_OFF.test(name(el)) ? false : null) })).filter((c) => c.on !== null).map((c) => ({ ...c, card: boxOf(c.el)?.last4 }));
  if (what) { const hits = turners.filter((c) => c.on === what.on && c.card === what.last4); return hits.length === 1 ? hits[0].el : null; }

  const cards = numbers(text(document.body)).map((last4) => {
    const mine = turners.filter((c) => c.card === last4), box = mine[0] && boxOf(mine[0].el).el, sums = box ? text(box).match(/\$\s?[\d,]+(?:\.\d{2})?/g) || [] : [];
    // the page offers to turn it on = it is off now
    return { last4, on: mine.length === 1 ? !mine[0].on : null, sum: sums.length === 1 ? sums[0] : null };
  });
  const DAY = /\b\d{1,2}[/ -](?:\d{1,2}|(?:de )?(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*)(?:[/ -](?:de )?\d{2,4})?\b|\b(?:hoy|ayer)\b/i, HOUR = /\b(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?\.?\s?(?:m\b\.?)?/i, SUM = /[-−]?\s?\$\s?[\d,]+(?:\.\d{2})?/;
  const ROW = 'li,tr,[role=row],[role=listitem]', moves = [];
  for (const row of [...document.querySelectorAll(ROW)].filter((r) => seen(r) && !r.querySelector(ROW))) {
    const s = text(row), sum = s.match(SUM), day = s.match(DAY)?.[0] || '', time = s.match(HOUR);
    if (!sum || s.length > 220 || (!day && !time) || /\+\s?\$/.test(s) || row.querySelector('input')) continue;
    const merchant = s.replace(/(?:[•·●*]{2,}|\b[xX]{2,}|terminaci[oó]n|termina(?:da)? en)[\s-]*\d{4}(?!\d)/gi, ' ').replace(SUM, ' ').replace(SUM, ' ').replace(DAY, ' ').replace(HOUR, ' ').replace(/[^\p{L}\p{N}&.' ]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (merchant) moves.push({ merchant, day, time: time ? time[0].trim() : '', hour: time ? (Number(time[1]) % (time[3] ? 12 : 24)) + (/p/i.test(time[3] || '') ? 12 : 0) : null, sum: sum[0], last4: numbers(s)[0] || null });
  }
  return { cards, moves: moves.slice(0, 40), out: controls.some((c) => /^(cerrar sesi[oó]n|salir|log ?(out|off)|desconectar(me)?)\b/i.test(name(c))) };
}

const money = (s) => (s == null ? null : Number(s.replace(/[^\d.]/g, '')) || 0);
export function any(bank) {
  const frames = (page) => page.frames().filter((f) => onBank(f.url(), bank.hosts));
  async function readAll(page) {
    const parts = (await Promise.all(frames(page).map((f) => f.evaluate(look, null).catch(() => null)))).filter(Boolean), cards = new Map();
    for (const c of parts.flatMap((p) => p.cards)) if (!cards.has(c.last4) || cards.get(c.last4).on === null) cards.set(c.last4, c);
    return { cards: [...cards.values()], moves: parts.flatMap((p) => p.moves), out: parts.some((p) => p.out) };
  }
  async function turn(page, last4, on, press) {
    for (const f of frames(page)) {
      const button = (await f.evaluateHandle(look, { last4, on })).asElement();
      if (!button) continue;
      await press(button);
      const sure = f.locator('dialog[open] button, [role=dialog] button, [role=alertdialog] button, [aria-modal=true] button').filter({ hasText: /^\s*s[ií],? /i });
      await sure.first().waitFor({ timeout: 1500 }).catch(() => {});
      if (await sure.count() === 1) await press(sure);
      return;
    }
    throw new Error('no clear button');
  }
  return {
    ...bank,
    /** Signed in = the page offers to sign out and shows a card or movements. */
    async inside(page) { const r = await readAll(page); return r.out && (r.cards.length > 0 || r.moves.length > 0); },
    async cards(page) { return (await readAll(page)).cards.map((c) => ({ last4: c.last4, kind: 'debit', balance: money(c.sum), on: c.on })); },
    async moves(page) {
      const { cards, moves } = await readAll(page), only = cards.length === 1 ? cards[0].last4 : null, seen = {};
      // no ids on the page: the same line twice is told apart by counting from the oldest
      return moves.reverse().map((m) => { const k = [m.day, m.time, m.merchant, m.sum].join('|'); seen[k] = (seen[k] || 0) + 1; return { id: `${k}|${seen[k]}`, last4: m.last4 || only, merchant: m.merchant, time: m.time, hour: m.hour, amount: money(m.sum) }; }).reverse();
    },
    off: (page, last4, press) => turn(page, last4, false, press),
    on: (page, last4, press) => turn(page, last4, true, press),
  };
}
