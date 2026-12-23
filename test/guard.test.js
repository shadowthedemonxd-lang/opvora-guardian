import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess, understand } from '../public/app/guard.js';

const habits = { usual: 420, merchants: ['market', 'bus'], devices: ['my phone'], trusted: [{ name: 'Sofía', city: 'Madrid' }] };
const pay = (o) => ({ type: 'payment', amount: 300, merchant: 'market', hour: 13, km: 2, recent: 0, ...o });
const login = (o) => ({ type: 'login', device: 'my phone', hour: 13, km: 2, ...o });

test('ordinary movements pass', () => {
  assert.equal(assess(pay(), habits).score, 0);
  assert.equal(assess(login(), habits).hold, false);
  assert.equal(assess(pay({ merchant: 'new shop' }), habits).hold, false);
});
test('a huge night purchase in a new shop is held', () => {
  const r = assess(pay({ amount: 18900, merchant: 'techzone', hour: 3 }), habits);
  assert.equal(r.hold, true);
  assert.deepEqual(r.reasons.map((x) => x.id), ['amount', 'merchant', 'night']);
});
test('far sign-ins are held unless that person was declared for that city', () => {
  const far = login({ device: 'unknown', km: 9000, person: 'Sofía', city: 'Madrid' });
  assert.equal(assess(far, habits).trusted, 'Sofía');
  assert.equal(assess(far, { ...habits, trusted: [] }).hold, true);
  assert.equal(assess({ ...far, city: 'Lagos' }, habits).hold, true);
});
test('"I am shopping" relaxes a burst, expires, and never covers a wild amount at night', () => {
  const pass = { why: 'shopping', until: 1000 };
  const burst = pay({ merchant: 'gift shop', recent: 6 });
  assert.equal(assess(burst, habits, null, 0).hold, true);
  assert.equal(assess(burst, habits, pass, 0).hold, false);
  assert.equal(assess(burst, habits, pass, 1001).hold, true);
  assert.equal(assess(pay({ amount: 18900, merchant: 'x', hour: 3 }), habits, pass, 0).hold, true);
});
test('answers in plain words are understood, denials never unlock', () => {
  assert.equal(understand('oh yeah im just buying many things right now'), 'shopping');
  assert.equal(understand('Estoy de viaje'), 'travel');
  assert.equal(understand('es mi hija Sofía'), 'family');
  assert.equal(understand('that was not me, I did not buy it'), null);
  assert.equal(understand('no fui yo, yo no compré nada'), null);
  assert.equal(understand("I didn't buy that"), null);
  assert.equal(understand('no compré eso'), null);
  assert.equal(understand('hello'), null);
});
