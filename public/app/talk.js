// Understands short messages to Guardian, in English and Spanish. Pure functions, no network.
// Anything that turns a card on or off is decided here, from the person's own words, never by the language model.
import { understand } from './guard.js';

export const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

/** Bills people name in different ways. The key is the shop key in the practice bank where there is one. */
const BILLS = {
  light: ['luz', 'light', 'electric\\w*', 'cfe'], water: ['agua', 'water', 'sacmex'], gas: ['gas', 'naturgy'], topup: ['telefono', 'celular', 'phone', 'telcel', 'movistar', 'recarga', 'topup'],
  internet: ['internet', 'wifi', 'telmex', 'izzi', 'totalplay', 'megacable'], rent: ['renta', 'rent', 'alquiler', 'arrend\\w*'], school: ['colegiatura', 'escuela', 'school', 'tuition', 'universidad'],
  tv: ['netflix', 'tv', 'disney\\w*', 'spotify', 'hbo\\w*'], insurance: ['seguro', 'insurance'], pharmacy: ['farmacia', 'pharmacy', 'medicin\\w*', 'doctor\\w*', 'dentist\\w*'], gifts: ['regalos?', 'gifts?', 'juguet\\w*', 'toys?'],
};
const AMOUNT = /\$?\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s?(mil|k)?\b(?!\s?(?:am|pm|de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)))/;
const FILLER = /\b(my|the|a|an|i|i'?m|will|i'?ll|pay|paying|is|are|coming|come|comes|expect|expecting|bill|bills|of|for|about|around|like|in|at|on|to|and|also|next|this|every|each|monthly|month|week|today|tomorrow|soon|pesos?|mxn|viene|vienen|llega|llegan|voy|vamos|a|pagar|pago|de|del|la|el|los|las|mi|mis|un|una|recibo|recibos|como|unos|unas|aprox\w*|cada|mes|mensual|semana|manana|hoy|y|e|tambien|por|para|en|me|van|cobrar|cobran|cobra|charge|charged|be|it'?s|es|son|proxim\w*|that|que|expected|there'?s|have|got|tengo|payment)\b/g;

/** "light 1,200 and rent 7000" -> [{ name: 'light', words, amount: 1200, monthly }, ...]. Needs an amount or a bill it knows. */
export function readBills(text) {
  const all = plain(text), monthly = /every month|monthly|each month|cada mes|mensual|todos los meses/.test(all);
  return all.split(/\s(?:and|y|e)\s|[;\n]|,(?!\d{3})/).flatMap((part) => {
    const m = part.match(AMOUNT), amount = m ? Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1) : null;
    const rest = m ? part.replace(m[0], ' ') : part, kind = Object.keys(BILLS).find((k) => BILLS[k].some((w) => new RegExp(`\\b${w}\\b`).test(rest)));
    if (kind) return [{ name: kind, known: true, words: BILLS[kind], amount, monthly }];
    const name = rest.replace(FILLER, ' ').replace(/[^\p{L}\d ]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!amount || amount < 10 || !name) return [];
    return [{ name, words: name.split(' ').filter((w) => w.length > 2).map((w) => w.replace(/\W/g, '')), amount, monthly }];
  }).filter((b) => b.words.length);
}

const DENY = /\b(no|not|never|nunca|jamas|ni|dont|didnt|wasnt)\b|n't\b/;
const NOTME = /\b(was ?n[o']?t me|wasnt me|not me|not mine|no fui|yo no|didn'?t (buy|do|make|spend)|did not (buy|do|make|spend)|no lo (compre|hice|reconozco)|no (la|lo)? ?reconozco|don'?t recogni[sz]e|no es mi[oa]|no era yo)\b/;
const STOLEN = /\b(stole|stolen|robbed|lost my (card|wallet|purse|phone)|me robaron|robaron|perdi mi|perdi la|se me perdio|extravie|hacked|hackearon|me clonaron|clonaron)\b/;
const OFF = /\b(turn|switch|shut)\b.{0,25}\boff\b|\b(lock|block|freeze)\b|\b(apag|bloque|congel)(a|ar|ala|as|alas|ame|amela|amelas|arla|arlas|uea|uear|uearla|ueala|en?)\b/;
const ON = /\b(unlock|unblock|unfreeze)\b|\b(turn|switch)\b.{0,25}\b(on|back on)\b|\b(desbloque|descongel|reactiv)\w*|\b(prend|enciend|encend|activ)(e|er|erla|erlas|ela|elas|eme|emela|emelas|es|a|ar|arla|ala|ame|amela)\b/;
const MINE = /\b(it was me|that was me|was me|was mine|it'?s mine|that'?s mine|i did (it|buy|that)|i (bought|made|paid)|yes,? i did|fui yo|era yo|si fui|yo (lo |la )?(compre|hice|pague)|lo compre|la hice yo|es mi[oa])\b/;
// Someone else telling the person what to write is how most of these thefts work.
const COACHED = /\b(bank|banco|bbva|santander|banamex|executive|ejecutiv[oa]|agent|agente|asesor\w*|support|soporte|police|policia|fiscalia|man|woman|senor\w*|he|she|they|el|ella|someone|alguien)\b.{0,40}\b(told|tells|asked|asks|says?|said|wants|dijo|dice|dicen|pidio|pide|piden|quiere)\b|\b(me dijeron|me dicen|me pidieron|me piden|i was told|on the phone with|estoy en (una )?llamada)\b/;
const WONDER = /^(why|how|what|when|who|is|did|does|are|was|should|por que|como|que|cuando|quien|es|debo|deberia|fue)\b/;

/**
 * What the person wants, or null when it is only conversation.
 * asking: the open question, 'mine' (was this you?) | 'bill' | 'name' | null. banks: [{ id, name }]
 * Returns { do: 'mine'|'notmine'|'lock'|'unlock'|'coached'|'night'|'bills'|'shopping'|'travel', bank?, all?, bills? }
 */
export function read(text, { asking = null, banks = [] } = {}) {
  const s = plain(text).replace(/^[¿¡"']+/, ''), bank = banks.find((b) => new RegExp(`\\b${plain(b.name)}\\b`).test(s))?.id;
  const where = { ...(bank ? { bank } : {}), ...(/\b(all|every|both|cards|todas|tarjetas|ambas)\b/.test(s) ? { all: true } : {}) };
  if (WONDER.test(s) && s.length > 12) return null; // a question about it, not an order
  const on = ON.test(s), mine = MINE.test(s) || (asking === 'mine' && /^(yes|yep|yeah|yup|si|sip|claro|correcto|asi es)\b/.test(s));
  if (COACHED.test(s) && (on || mine)) return { do: 'coached', ...where };
  if (NOTME.test(s)) return { do: 'notmine', ...where };
  if (STOLEN.test(s)) return { do: 'lock', ...where };
  const deny = DENY.test(s);
  if (asking === 'mine' && /^(no|nope|nel|para nada)\b[.! ]*$/.test(s)) return { do: 'notmine', ...where };
  if (on && !deny) return { do: 'unlock', ...where };
  if (OFF.test(s) && !deny && !on) return { do: 'lock', ...where };
  if (mine && !deny && asking === 'mine') return { do: 'mine', ...where };
  if (/\b(good ?night|buenas noches|going to (bed|sleep)|(a|me voy a) dormir)\b/.test(s) && !deny) return { do: 'night' };
  if (deny || s.includes('?')) return null;
  const bills = readBills(s);
  if (bills.length && (asking === 'bill' || /\b(bills?|recibos?|expect\w*|coming|viene|vienen|llega|llegan|voy a pagar|i'?ll pay|going to pay|will (pay|be charged)|van a cobrar|cobran|charg\w* me|(gonna|going to) charge|cada mes|every month|monthly)\b/.test(s))) return { do: 'bills', bills };
  const why = understand(s);
  if ((why === 'shopping' || why === 'travel') && (asking || /\b(i'?m|im|i am|we'?re|we are|estoy|ando|andamos|estamos|voy|me voy|salgo)\b/.test(s))) return { do: why };
  return null;
}

/**
 * The model may add marks to its answer: [[lock:bbva]] turns a card off, which can always be undone.
 * Turning on and expected bills are only ever offered as a button. Everything else in the marks is ignored.
 */
export function marks(answer, banks) {
  const out = { text: answer.replace(/\[\[[^\]]*(\]\]?|$)/g, '').trim(), lock: null, offer: [] };
  for (const [, what, arg = ''] of answer.matchAll(/\[\[(lock|unlock|bill|night)(?::([^\]]*))?\]\]/g)) {
    const bank = banks.find((b) => b.id === plain(arg) || plain(b.name) === plain(arg))?.id;
    if (what === 'lock' && bank) out.lock ??= bank;
    else if (what === 'unlock' && bank) out.offer.push({ do: 'unlock', bank });
    else if (what === 'night') out.offer.push({ do: 'night' });
    else if (what === 'bill') { const bills = readBills(arg); if (bills.length) out.offer.push({ do: 'bills', bills }); }
  }
  return out;
}

/** Card numbers never leave the page, even if someone types one. */
export const hideNumbers = (s) => s.replace(/(?:\d[ -]?){12,19}/g, '[number hidden] ');
