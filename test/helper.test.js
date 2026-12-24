import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { mayPress, mayPressOn, onBank, refuse, masked, money } from '../helper/rules.js';

test('only buttons that turn a card off may be pressed', () => {
  for (const ok of ['Apagar tarjeta 4417', 'Sí, apagar', 'Turn off card', 'Bloqueo temporal']) assert.ok(mayPress(ok), ok);
  for (const no of ['Prender tarjeta', 'Transferir', 'Apagar y transferir', 'Pagar', 'Desbloquear', 'Bloquear', 'Cancelar tarjeta', 'Continuar', '', 'Apagar límite', `Apagar ${'x'.repeat(80)}`]) assert.ok(!mayPress(no), no);
});
test('turning on is its own short list, and never covers purchases abroad or limits', () => {
  for (const ok of ['Prender tarjeta 4417', 'Sí, prender', 'Encender tarjeta', 'Turn on card']) assert.ok(mayPressOn(ok), ok);
  for (const no of ['Apagar tarjeta', 'Encender compras internacionales', 'Prender y transferir', 'Desbloquear', 'Activar tarjeta nueva', 'Continuar', '']) assert.ok(!mayPressOn(no), no);
});
test('only the bank’s own address counts as the bank', () => {
  const hosts = ['www.bbva.mx'];
  assert.ok(onBank('https://www.bbva.mx/tarjetas', hosts)); assert.ok(onBank('https://portal.bbva.mx/', ['bbva.mx'])); assert.ok(!onBank('https://notbbva.mx/', ['bbva.mx']));
  for (const no of ['http://www.bbva.mx/', 'https://www.bbva.mx.evil.com/', 'https://evil.com/www.bbva.mx', 'https://www.bbva.mx@evil.com/', 'about:blank', '']) assert.ok(!onBank(no, hosts), no);
});
test('the helper answers only the Guardian page with the key', () => {
  const rules = { port: 8791, origins: ['http://localhost:8788'], key: 'secret' }, good = { host: '127.0.0.1:8791', origin: 'http://localhost:8788', authorization: 'Bearer secret' };
  assert.equal(refuse(good, rules), 0);
  assert.equal(refuse({ ...good, origin: 'https://evil.com' }, rules), 403);
  assert.equal(refuse({ ...good, host: 'evil.com:8791' }, rules), 421);
  assert.equal(refuse({ ...good, authorization: 'Bearer nope' }, rules), 401);
  assert.equal(refuse({ ...good, authorization: undefined }, rules), 401);
});
test('numbers are hidden and amounts are read', () => { assert.equal(masked('Tarjeta  4417\n$80'), 'Tarjeta #### $##'); assert.equal(money('-$8,900.50'), 8900.5); });
test('the helper has no code that types', async () => {
  const files = (await readdir(new URL('../helper/', import.meta.url), { recursive: true })).filter((f) => f.endsWith('.js'));
  for (const f of files) assert.doesNotMatch(await readFile(new URL(`../helper/${f}`, import.meta.url), 'utf8'), /\.(fill|type|pressSequentially|insertText)\(|\.keyboard\b/, f);
});
