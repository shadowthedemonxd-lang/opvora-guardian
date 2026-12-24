// Recipe for the practice bank. A real bank gets a file like this one, written with that bank's own page open (npm run helper:look).
// Fixed steps, no AI: free, instant, and always the same.
import { money } from '../rules.js';

const HOST = 'localhost:8792';
export default {
  id: 'practica', name: 'Banco de Práctica', hosts: [HOST], start: `http://${HOST}/`,
  inside: (page) => page.getByRole('heading', { name: 'Mis tarjetas' }).isVisible(),
  async cards(page) {
    const rows = await page.locator('[data-card]').evaluateAll((els) => els.map((el) => ({ last4: el.querySelector('.num').textContent.slice(-4), balance: el.querySelector('.sum').textContent, state: el.querySelector('.state').textContent })));
    return rows.map((r) => ({ last4: r.last4, kind: 'debit', balance: money(r.balance), on: r.state.trim() !== 'Apagada' }));
  },
  async moves(page) {
    const last4 = (await page.locator('[data-card] .num').textContent()).slice(-4);
    const rows = await page.locator('#moves li').evaluateAll((els) => els.map((el) => ({ id: el.dataset.id, merchant: el.querySelector('b').textContent, time: el.querySelector('time').textContent, amount: el.querySelector('.sum').textContent })));
    return rows.slice(0, 30).map((r) => ({ id: r.id, last4, merchant: r.merchant.slice(0, 40), time: r.time, hour: Number(r.time.split(':')[0]), amount: money(r.amount) }));
  },
  async off(page, last4, press) {
    await press(page.getByRole('button', { name: `Apagar tarjeta ${last4}` }));
    await press(page.getByRole('button', { name: 'Sí, apagar' }));
  },
  on: (page, last4, press) => press(page.getByRole('button', { name: `Prender tarjeta ${last4}` })),
};
