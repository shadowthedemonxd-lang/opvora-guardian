import test from 'node:test';
import assert from 'node:assert/strict';
import { startWatch } from '../helper/watch.js';

const old = [{ id: 'a', last4: '4417', merchant: 'Pan', amount: 90, hour: 9 }, { id: 'b', last4: '4417', merchant: 'Súper', amount: 300, hour: 18 }];
/** A pretend bank window, and a clock moved by hand. */
async function setup(t, { works = true } = {}) {
  const bank = { moves: [...old], inside: true, off: 0, works }, clock = { t: 1e12 };
  const guardian = { state: async () => ({ inside: bank.inside, cards: [{ last4: '4417', on: bank.byHand ?? !bank.off }], moves: [...bank.moves] }), off: async (last4) => { assert.equal(last4, '4417'); if (!bank.works) return false; bank.off++; return true; }, on: async () => { bank.on = (bank.on ?? 0) + 1; bank.off = 0; return true; } };
  const w = startWatch(guardian, { wait: 60e3, every: 1e9, now: () => clock.t });
  t.after(() => w.stop());
  await new Promise((ok) => setTimeout(ok, 5));
  return { bank, clock, w, charge: async (o) => { bank.moves.unshift({ id: `n${bank.moves.length}`, last4: '4417', merchant: 'Rara', amount: 8900, hour: 3, ...o }); await w.look(); } };
}
test('asleep: a clear theft at 3 a.m. turns the card off with nobody there, and is told later', async (t) => {
  const { bank, w, charge } = await setup(t);
  assert.equal(w.state().cases.length, 0, 'old movements are not news');
  await charge();
  assert.equal(bank.off, 1);
  assert.deepEqual(w.state().cases.map((c) => c.status), ['off']);
  await w.answer(w.state().cases[0].id, 'no');
  assert.equal(w.state().cases.length, 0); assert.equal(bank.off, 1, 'pressed only once');
});
test('awake: it asks, and acts only when the minute is over', async (t) => {
  const { bank, clock, w, charge } = await setup(t);
  await charge({ hour: 14 }); assert.equal(bank.off, 0); // strange, but someone can answer
  clock.t += 59e3; await w.look(); assert.equal(bank.off, 0);
  clock.t += 2e3; await w.look(); assert.equal(bank.off, 1);
});
test('"it was me" in time leaves the card alone; ordinary charges are never touched', async (t) => {
  const { bank, clock, w, charge } = await setup(t);
  await charge({ hour: 14 }); await w.answer(w.state().cases[0].id, 'yes');
  await charge({ merchant: 'Pan', amount: 95, hour: 3 });
  clock.t += 1e6; await w.look(); assert.equal(bank.off, 0);
});
test('told to always ask, it never acts alone', async (t) => {
  const { bank, clock, w, charge } = await setup(t);
  w.tell({ auto: false }); await charge(); clock.t += 1e7; await w.look();
  assert.equal(bank.off, 0); assert.equal(w.state().cases[0].until, null);
  assert.equal((await w.answer(w.state().cases[0].id, 'no')).off, true); assert.equal(bank.off, 1);
});
test('a failed try is reported as failed and tried again', async (t) => {
  const { bank, w, charge } = await setup(t, { works: false });
  await charge(); assert.equal(w.state().cases[0].status, 'failed');
  bank.works = true; await w.look(); assert.equal(w.state().cases[0].status, 'off');
});
test('"it was me" afterwards turns the card on again, and announced spending is let through', async (t) => {
  const { bank, w, charge } = await setup(t);
  await charge(); assert.equal(bank.off, 1);
  assert.deepEqual(await w.answer(w.state().cases[0].id, 'yes'), { off: false, on: true }); assert.equal(bank.on, 1);
  w.tell({ bills: [{ id: 'b', shop: 'Rara', words: [], amount: 8900, until: 2e12 }, { id: 'c', words: ['luz', '(a+)+$'], amount: 9000, until: 2e12 }] });
  await charge(); await charge({ merchant: 'CFE Luz', amount: 9000 }); assert.equal(bank.off, 0);
  await charge({ merchant: 'CFE Luz', amount: 9000 }); assert.equal(bank.off, 1, 'a bill comes once');
});
test('night lock: off at bedtime, once, and on only when the person says so', async (t) => {
  const { bank, clock, w } = await setup(t);
  clock.t = new Date(2026, 11, 24, 22, 0).getTime(); w.tell({ night: { on: true, from: '23:00', to: '07:00' } }); await w.look(); assert.equal(bank.off, 0);
  clock.t += 3700e3; await w.look(); assert.equal(bank.off, 1); assert.equal(w.state().cases[0].night, '2026-12-24');
  await w.answer(w.state().cases[0].id, 'yes'); assert.equal(bank.off, 0);
  clock.t += 3600e3; await w.look(); assert.equal(bank.off, 0, 'turned on by hand at night: it stays on');
});
test('turning the card on in the bank itself is an answer too', async (t) => {
  const { bank, w, charge } = await setup(t);
  await charge(); assert.equal(w.state().cases.length, 1);
  bank.byHand = true; await w.look(); assert.equal(w.state().cases.length, 0);
});
