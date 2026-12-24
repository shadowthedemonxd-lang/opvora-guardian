// The Guardian's judgement: compares one movement or sign-in with the person's own habits.
// Pure functions, no network. The demo feeds it a pretend bank; real bank alerts can feed it the same shape later.

/** At or above this, the movement is held and the person is asked. */
export const HOLD_AT = 60;

/**
 * event: { type: 'payment'|'login', amount?, merchant?, hour, km, device?, person?, city?, recent? }
 *   km = distance from where the person usually is; recent = payments in the last 10 minutes
 * habits: { usual, merchants: [], devices: [], trusted: [{ name, city }], bills: [] }; bills = spending the person said is coming, see `expected`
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
    const bill = expected(event, habits, now);
    if (bill && !(event.km >= 300 && active !== 'travel')) return { score: 0, reasons: [{ id: 'expected' }], hold: false, bill: bill.id };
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

/**
 * The bill the person announced that this payment matches, if any.
 * bill: { id, name, words: [], amount|null, monthly, until, shop? } where shop = that exact shop ("it was me"), words = any of them in the shop's name.
 * It covers up to 15% more than the amount they said; without an amount, never something wildly out of scale.
 */
export function expected(event, habits, now = Date.now()) {
  const name = `${event.merchant} ${event.text || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (habits.bills || []).find((b) => b.until > now && (b.shop ? b.shop === event.merchant : b.words.some((w) => new RegExp(`\\b${w}\\b`).test(name)))
    && (b.amount ? event.amount <= b.amount * 1.15 : event.amount < habits.usual * 20));
}

/** Night lock. night: { on, from: '23:00', to: '07:00' }. Returns which night it is (the date it began), or null when it is not night. */
export function nightOf(night, now = new Date()) {
  if (!night?.on || !/^\d\d:\d\d$/.test(night.from) || !/^\d\d:\d\d$/.test(night.to) || night.from === night.to) return null;
  const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, late = at >= night.from, early = at < night.to;
  if (night.from < night.to ? !(late && early) : !(late || early)) return null;
  const began = new Date(now); if (night.from > night.to && !late) began.setDate(began.getDate() - 1);
  return `${began.getFullYear()}-${began.getMonth() + 1}-${began.getDate()}`;
}

/** At or above this, Guardian doesn't wait for an answer. */
export const SURE_AT = 80;
/** How long it waits for an answer the rest of the time, in ms. */
export const WAIT = 60e3;
/**
 * What to do about a judged movement: 'pass', 'ask' (and act if nobody answers in WAIT) or 'block' first and tell the person after.
 * It acts first when it is sure, and in the small hours, when nobody is awake to ask. Turning a card off can be undone; a charge often can't.
 * auto: false = the person wants to be asked every time, with no time limit.
 */
export function decide(verdict, event, auto = true) {
  if (!verdict.hold) return 'pass';
  return auto && (verdict.score >= SURE_AT || event.hour < 6) ? 'block' : 'ask';
}

/**
 * The person's own rules for one card, checked before anything else. Nothing to judge: the answer is simply no.
 * controls: { frozen, online, abroad, cap } where cap is the most one payment may cost (null = no limit)
 * Returns null when the payment may go on, or which rule stopped it.
 */
export function refusedBy(event, controls, pass = null, now = Date.now()) {
  if (event.type === 'login') return null;
  if (controls.frozen) return 'frozen';
  if (event.online && !controls.online) return 'online';
  if (event.km >= 300 && !controls.abroad && !(pass?.why === 'travel' && pass.until > now)) return 'abroad';
  if (controls.cap != null && event.amount > controls.cap) return 'cap';
  return null;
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
