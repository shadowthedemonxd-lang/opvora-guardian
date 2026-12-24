import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { openWindow, control } from '../helper/window.js';
import { startBank } from '../helper/practice-bank/server.js';
import practica from '../helper/banks/practica.js';

const chrome = existsSync('/Applications/Google Chrome.app');
test('practice bank: the person signs in, Guardian sees a charge and turns the card off', { skip: !chrome && 'needs Google Chrome' }, async () => {
  process.env.GUARDIAN_HEADLESS = '1';
  const port = 8795, bank = { ...practica, hosts: [`localhost:${port}`] }, server = await startBank({ port });
  const { browser, page } = await openWindow(`http://localhost:${port}/`), guardian = control(page, bank);
  try {
    assert.equal((await guardian.state()).inside, false);
    assert.equal(await guardian.off('4417'), false, 'nothing can be done before signing in');
    await page.getByLabel('Usuario').fill('practica'); await page.getByLabel('Contraseña').fill('guardian'); await page.getByLabel('Código').fill('246810'); // the person's part
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.getByRole('heading', { name: 'Mis tarjetas' }).waitFor();
    const before = await guardian.state();
    assert.deepEqual([before.inside, before.cards[0].on, before.moves.length], [true, true, 3]);
    await page.getByRole('button', { name: 'Cargo raro' }).click(); await page.getByText('Electrónica Global').waitFor();
    const move = (await guardian.state()).moves[0];
    assert.deepEqual([move.merchant, move.amount, move.hour], ['Electrónica Global', 8900, 3]);
    assert.equal(await guardian.off('0000'), false, 'an unknown card is never "off"');
    assert.equal(await guardian.off('4417'), true);
    assert.equal((await guardian.state()).cards[0].on, false);
    await page.goto('about:blank');
    assert.equal((await guardian.state()).inside, false);
  } finally { await browser.close(); server.close(); }
});
