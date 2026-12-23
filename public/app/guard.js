// The Guardian's judgement: compares one movement or sign-in with the person's own habits.
// Pure functions, no network. The demo feeds it a pretend bank; real bank alerts can feed it the same shape later.

/** At or above this, the movement is held and the person is asked. */
export const HOLD_AT = 60;

/**
 * event: { type: 'payment'|'login', amount?, merchant?, hour, km, device?, person?, city?, recent? }
 *   km = distance from where the person usually is; recent = payments in the last 10 minutes
 * habits: { usual, merchants: [], devices: [], trusted: [{ name, city }] }
 * pass: null | { why: 'shopping'|'travel', until } what the person told the Guardian
 * Returns { score, reasons: [{ id, n? }], hold, trusted? }
 */
export function assess(event, habits, pass = null, now = Date.now()) {
  const active = pass && pass.until > now ? pass.why : null;
  const reasons = [];
  let score = 0;
  const add = (id, points, n) => { score += points; reasons.push(n == null ? { id } : { id, n }); };
  const night = event.hour < 6;

  if (event.type === 'login') {
    const friend = habits.trusted.find((p) => p.name === event.person && p.city === event.city);
    if (friend) return { score: 0, reasons: [{ id: 'trusted' }], hold: false, trusted: friend.name };
    if (event.km >= 300 && active !== 'travel') add('far', 45, event.km);
    if (!habits.devices.includes(event.device)) add('device', 25);
    if (night) add('night', 15);
  } else {
    const times = Math.round(event.amount / habits.usual);
    // "I'm shopping" covers bigger and more frequent payments, but never one that is wildly out of scale
    if (times >= 20) add('amount', 45, times);
    else if (active !== 'shopping' && times >= 3) add('amount', times >= 8 ? 30 : 15, times);
    if (active !== 'shopping') {
      if (!habits.merchants.includes(event.merchant)) add('merchant', 15);
      if (event.recent >= 5) add('burst', 45, event.recent);
    }
    if (event.km >= 300 && active !== 'travel') add('far', 20, event.km);
    if (night) add('night', 20);
  }
  score = Math.min(100, score);
  return { score, reasons, hold: score >= HOLD_AT };
}

/** Understands a short answer such as "I'm just buying many things right now". Returns 'shopping', 'travel', 'family' or null. */
export function understand(text) {
  const s = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(no|not|never|nunca|nobody|nadie|jamas)\b|n['’]t\b|\b(didnt|wasnt|dont)\b/.test(s)) return null; // any denial, even clumsy, must never unlock anything
  if (/famil|\b(son|daughter|hij[oa]|niet[oa]|sister|brother|herman[oa]|mom|dad|mama|papa|wife|husband|espos[oa]|sobrin[oa]|prim[oa])\b/.test(s)) return 'family';
  if (/travel|trip|holiday|vacation|airport|viaj|vacacion|aeropuerto|de paseo/.test(s)) return 'travel';
  if (/buy|bought|shop|purchas|gift|christmas|compr|regalo|navidad|tienda/.test(s)) return 'shopping';
  return null;
}
