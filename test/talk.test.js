import test from 'node:test';
import assert from 'node:assert/strict';
import { read, readBills, marks, hideNumbers } from '../public/app/talk.js';
import { assess, nightOf } from '../public/app/guard.js';

const banks = [{ id: 'bbva', name: 'BBVA' }, { id: 'nu', name: 'Nu' }], ask = (s) => read(s, { asking: 'mine', banks })?.do ?? null, free = (s) => read(s, { banks })?.do ?? null;
test('"it was me" and "it wasn’t me", however they are written', () => {
  for (const s of ['yes', 'yeah it was me', 'Sí, fui yo', 'si', 'I bought that', 'yo lo compré', 'that was me bro']) assert.equal(ask(s), 'mine', s);
  for (const s of ['no', 'No.', "it wasn't me", 'it wasnt me', 'no fui yo', 'yo no compré nada', "I didn't buy that", 'no lo reconozco', 'not me']) assert.equal(ask(s), 'notmine', s);
});
test('turning on and off by asking', () => {
  for (const s of ['unlock my card', 'turn my BBVA card on', 'can you turn it back on', 'préndela', 'desbloquea mi tarjeta', '¿me prendes la tarjeta?', 'it was me, unlock it']) assert.equal(ask(s), 'unlock', s);
  for (const s of ['turn off my card', 'lock my nu card', 'apaga mi tarjeta', 'bloquea todas mis tarjetas', 'me robaron la cartera', 'my card was stolen', 'I lost my purse']) assert.equal(free(s), 'lock', s);
  assert.deepEqual(read('lock my Nu card', { banks }), { do: 'lock', bank: 'nu' });
  assert.equal(read('bloquea todas mis tarjetas', { banks }).all, true);
});
test('denials, questions and small talk never touch a card', () => {
  for (const s of ["don't unlock it", 'no la prendas', 'why did you turn off my card?', '¿por qué apagaste mi tarjeta?', 'what happens when a card is off', 'is this shop safe?', 'hello', 'never turn it on', 'thanks']) assert.equal(ask(s), null, s);
  assert.equal(free('yes'), null, 'a loose yes answers nothing');
  assert.equal(free('it was me'), null, 'nothing was asked');
});
test('when someone else is giving the instructions, the card stays off', () => {
  for (const s of ['the bank told me to unlock my card', 'un señor del banco me dijo que la prenda', 'he says I have to turn it on', 'me dijeron que la desbloquee', 'the agent asked me to say it was me']) assert.equal(ask(s), 'coached', s);
});
test('bills in plain words', () => {
  const b = (s) => readBills(s).map((x) => [x.name, x.amount, x.monthly]);
  assert.deepEqual(b('light 1,200'), [['light', 1200, false]]);
  assert.deepEqual(b('mi recibo de luz como de 900 y la renta 7 mil cada mes'), [['light', 900, true], ['rent', 7000, true]]);
  assert.deepEqual(b('Coppel 2500'), [['coppel', 2500, false]]);
  assert.deepEqual(b('hello there'), []);
  assert.equal(free('my light bill of 1200 is coming'), 'bills'); assert.equal(free('I have 3 cats'), null);
  assert.equal(free('netflix is gonna charge me 299 this friday'), 'bills'); assert.deepEqual(b('netflix is gonna charge me 299 this friday'), [['tv', 299, false]]); assert.equal(free('good night'), 'night'); assert.equal(free('estoy de viaje'), 'travel'); assert.equal(free("I'm out shopping"), 'shopping');
});
test('an announced bill goes through; more than announced, or another shop, does not', () => {
  const habits = { usual: 420, merchants: [], devices: [], trusted: [], bills: [{ id: 'x', ...readBills('luz 9000')[0], until: 2 }, { id: 's', shop: 'electronics', words: [], amount: 18900, until: 2 }] };
  const pay = (o, now = 1) => assess({ type: 'payment', hour: 3, km: 0, recent: 0, ...o }, habits, null, now);
  assert.equal(pay({ merchant: 'CFE Luz', amount: 9400 }).bill, 'x');
  assert.equal(pay({ merchant: 'CFE Luz', amount: 12000 }).hold, true);
  assert.equal(pay({ merchant: 'Otra tienda', amount: 9000 }).hold, true);
  assert.equal(pay({ merchant: 'electronics', amount: 18900 }).bill, 's');
  assert.equal(pay({ merchant: 'CFE Luz', amount: 9000 }, 3).hold, true, 'it was for this month only');
  assert.equal(pay({ merchant: 'CFE Luz', amount: 9000, km: 5000 }).hold, true, 'not from another country');
});
test('the model may lock; unlocking is only ever offered', () => {
  const m = marks('I turned it off. [[lock:bbva]] [[unlock:nu]] [[delete:all]] [[bill:luz 900]]', banks);
  assert.equal(m.text, 'I turned it off.'); assert.equal(m.lock, 'bbva'); assert.deepEqual(m.offer.map((o) => o.do), ['unlock', 'bills']);
  assert.equal(marks('Hold on [[lo', banks).text, 'Hold on'); assert.equal(marks('[[lock:other]]', banks).lock, null);
  assert.equal(hideNumbers('my card 4152 3136 1234 5678 ok').includes('5678'), false); assert.equal(hideNumbers('it was 18900'), 'it was 18900');
});
test('night lock knows which night it is, across midnight', () => {
  const n = { on: true, from: '23:00', to: '07:00' }, at = (h, d = 24) => nightOf(n, new Date(2026, 11, d, h));
  assert.equal(at(22), null); assert.equal(at(23), '2026-12-24'); assert.equal(at(3, 25), '2026-12-24'); assert.equal(at(7, 25), null);
  assert.equal(nightOf({ ...n, on: false }, new Date(2026, 11, 24, 23)), null);
});
