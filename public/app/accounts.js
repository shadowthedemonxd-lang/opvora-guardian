// The accounts on the main card. Practice data only: no bank is connected, and nothing here leaves the page.
// The shape is the one a bank-reading service would fill in later, so the screens won't have to change.

/** Names people will recognise when choosing. No logos and no real connection: the screens say so. */
export const BANKS = {
  bbva: { name: 'BBVA', tint: '#1f4f86' }, santander: { name: 'Santander', tint: '#96393a' }, nu: { name: 'Nu', tint: '#6a4691' },
  banorte: { name: 'Banorte', tint: '#6d4650' }, hsbc: { name: 'HSBC', tint: '#4c5965' }, azteca: { name: 'Banco Azteca', tint: '#2b6b55' },
  banamex: { name: 'Banamex', tint: '#2d5a78' }, scotiabank: { name: 'Scotiabank', tint: '#8a3f4a' }, inbursa: { name: 'Inbursa', tint: '#3f4f7a' }, banregio: { name: 'Banregio', tint: '#7a5230' },
  practica: { name: 'Banco de Práctica', tint: '#3c6473', live: true }, // read from the helper's bank window, never chosen from the list
};
export const SPENDS = ['food', 'home', 'move', 'shop'];
/** Which kind of spending each shop counts as. */
export const KIND_OF = { market: 'food', bakery: 'food', coffee: 'food', bus: 'move', light: 'home', water: 'home', topup: 'home', pharmacy: 'shop', electronics: 'shop', gifts: 'shop' };

const make = (bank, kind, last4, balance, [food, home, move, shop]) => ({ id: bank, bank, kind, last4, balance, spent: { food, home, move, shop }, controls: { frozen: false, online: true, abroad: false, cap: null } });
/** What a newly linked practice account looks like. */
const SAMPLES = {
  bbva: ['debit', '4821', 16210.4, [3120, 1894, 412, 760]], santander: ['debit', '0937', 8108, [1240, 2310, 96, 0]], nu: ['credit', '5516', 3480, [0, 299, 540, 2641]],
  banorte: ['debit', '7704', 5260.75, [880, 0, 310, 420]], hsbc: ['credit', '2268', 1935, [410, 0, 0, 1525]], azteca: ['debit', '6143', 2750, [640, 350, 120, 0]],
  banamex: ['debit', '3391', 6420.3, [910, 640, 205, 380]], scotiabank: ['credit', '8052', 2210, [330, 0, 480, 1400]], inbursa: ['debit', '1476', 3890, [520, 410, 0, 260]], banregio: ['debit', '9627', 4175.5, [700, 280, 190, 150]],
};
let list = ['bbva', 'santander', 'nu'].map((b) => make(b, ...SAMPLES[b]));

const listeners = new Set();
export const onAccounts = (fn) => listeners.add(fn);
export const changed = () => listeners.forEach((fn) => fn());
export const accounts = () => list;
export const account = (id) => list.find((a) => a.id === id);
export function link(bank) { if (!account(bank) && SAMPLES[bank]) { list = [...list, make(bank, ...SAMPLES[bank])]; changed(); } }
/** One bank can have several cards in its window. */
export const liveId = (bank, last4) => `${bank}-${last4}`;
/** A card seen in the helper's bank window, in place of the practice account of that bank. It is turned on and off there, by pressing the bank's own button. balance null = the page didn't say it clearly. */
export function addLive(bank, c) { list = [...list.filter((a) => a.live || a.bank !== bank), { ...make(bank, c.kind, c.last4, c.balance, [0, 0, 0, 0]), id: liveId(bank, c.last4), live: true }]; list.at(-1).controls.frozen = c.on === false; changed(); }
let live = () => {};
export const onFreezeLive = (fn) => { live = fn; };
let close = () => {};
export const onCloseLive = (fn) => { close = fn; };
/** Unlinking a real bank ends its window too, so all its cards go. */
export function unlink(id) { const gone = account(id); if (gone?.live) close(gone.bank); list = list.filter((a) => (gone?.live ? !(a.live && a.bank === gone.bank) : a.id !== id)); changed(); }
export function freeze(which, on) { list.forEach((a) => { if (which !== 'all' && a.id !== which) return; if (!a.live) a.controls.frozen = on; else if (a.controls.frozen !== on) live(a, on); }); changed(); }
export function pay(a, merchant, amount) { a.balance += a.kind === 'credit' ? amount : -amount; a.spent[KIND_OF[merchant] || 'shop'] += amount; changed(); }

export const spentOn = (a) => SPENDS.reduce((n, k) => n + a.spent[k], 0);
export function totals(of = list) {
  return of.reduce((n, a) => ({ have: n.have + (a.kind === 'debit' ? a.balance : 0), owe: n.owe + (a.kind === 'credit' ? a.balance : 0), spent: n.spent + spentOn(a) }), { have: 0, owe: 0, spent: 0 });
}
