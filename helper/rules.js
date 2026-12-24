// What the helper may and may not do. Small, pure and tested: everything that touches a bank page goes through here.
import { timingSafeEqual } from 'node:crypto';

// "Bloquear" alone is left out: at some banks it kills the card for good, and turning it off is the one that can be undone.
const OFF = /^(s[ií],? )?(apagar|apagado temporal|bloqueo temporal|bloquear temporalmente|congelar|turn off|freeze)\b/i;
const NEVER = /\b(transfer|enviar|pagar|retir|prender|encender|desbloquear|unlock|unfreeze|turn on|send|pay\b|withdraw|cancel|eliminar|l[ií]mite|limit)/i; // from the start of a word: "apagar" contains "pagar"
/** The helper presses only buttons that turn a card off. It has no code to type, send money, or turn a card back on. */
export const mayPress = (name) => { const s = String(name).replace(/\s+/g, ' ').trim(); return s.length < 60 && OFF.test(s) && !NEVER.test(s); };

/** True only on the bank's own pages, so a link that leads elsewhere is never read or pressed. */
export function onBank(url, hosts) {
  try { const u = new URL(url); return (u.protocol === 'https:' || u.hostname === 'localhost') && hosts.includes(u.host); } catch { return false; }
}

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
/** Who may talk to the helper: this computer, the Guardian page, with the key. Returns an HTTP status, 0 = welcome. */
export function refuse({ host, origin, authorization }, { port, origins, key }) {
  if (host !== `127.0.0.1:${port}`) return 421; // another site's name pointed at this computer
  if (origin && !origins.includes(origin)) return 403;
  if (!same(authorization ?? '', `Bearer ${key}`)) return 401;
  return 0;
}

/** For the list `look` prints: button names without amounts or card numbers. */
export const masked = (s) => String(s).replace(/\s+/g, ' ').trim().replace(/\d/g, '#').slice(0, 60);
export const money = (s) => Number(String(s).replace(/[^\d.]/g, '')) || 0;
