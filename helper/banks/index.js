// The banks whose window Guardian can open. Addresses are fixed here: a page or a message can never choose where to go.
// checked = what is known so far. 'opens': its public page loads in the helper's window (24 December 2026). Nobody has signed in to any of them yet,
// so reading and turning off cards is unproven there. They all use the general reader (any.js) until one needs a recipe of its own.
// Santander, Banorte, Banco Azteca and BanCoppel refused the helper's window; that is their decision and it is not worked around.
import practica from './practica.js';
import { any } from './any.js';

const real = (id, name, domain, start = `https://www.${domain}/`) => any({ id, name, hosts: [domain], start, checked: 'opens' });
export const banks = Object.fromEntries([
  { ...practica, checked: 'works' },
  real('bbva', 'BBVA', 'bbva.mx'), real('banamex', 'Banamex', 'banamex.com'), real('hsbc', 'HSBC', 'hsbc.com.mx'),
  real('scotiabank', 'Scotiabank', 'scotiabank.com.mx'), real('inbursa', 'Inbursa', 'inbursa.com'), real('banregio', 'Banregio', 'banregio.com'),
].map((b) => [b.id, b]));
