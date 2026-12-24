// The bank windows: ordinary Chrome windows the person signs in to by themselves.
// Nothing is kept: when they close, the sessions are gone. This file has no function that types, on purpose.
import { chromium } from 'playwright-core';
import { mayPress, mayPressOn, onBank } from './rules.js';

export async function openWindow(url) {
  const browser = await chromium.launch({ channel: 'chrome', headless: process.env.GUARDIAN_HEADLESS === '1' });
  const context = await browser.newContext({ viewport: null, acceptDownloads: false });
  context.setDefaultTimeout(4000); // in an emergency, a quick "I couldn't" beats a long wait
  const page = await context.newPage();
  await page.goto(url, { timeout: 30e3 });
  return { browser, context, page };
}
/** Opens another bank next to the ones already open. */
export async function openBank(context, bank) { const page = await context.newPage(); await page.goto(bank.start, { timeout: 30e3, waitUntil: 'domcontentloaded' }).catch(() => {}); return page; }
/** The newest window that is on this bank's own address: signing in often opens a new one. */
export const pageOf = (context, bank) => () => context.pages().filter((p) => onBank(p.url(), bank.hosts)).at(-1);

/** One bank. `at` is its page, or a function that finds it. `bank` is a recipe from helper/banks. */
export function control(at, bank) {
  let last = Promise.resolve();
  const oneAtATime = (fn) => (last = last.then(fn, fn)), now = typeof at === 'function' ? at : () => at;
  const here = (page) => page && !page.isClosed() && onBank(page.url(), bank.hosts);

  /** Presses a button only if its name is one that does what was asked, on the bank's own page. */
  const presser = (page, allowed) => async (button) => {
    const name = (await button.getAttribute('aria-label')) || (await button.innerText());
    if (!here(page)) throw new Error('not on the bank page');
    if (!allowed(name)) throw new Error('that button is not allowed');
    await button.click({ timeout: 5000 });
  };
  /** Resolves true only if the bank's page itself ends up saying the card is that way. */
  const turn = (last4, on) => oneAtATime(async () => {
    const page = now();
    if (!here(page) || !(await bank.inside(page).catch(() => false))) return false;
    const done = async () => (await bank.cards(page)).find((c) => c.last4 === last4)?.on === on;
    if (await done()) return true;
    try { await bank[on ? 'on' : 'off'](page, last4, presser(page, on ? mayPressOn : mayPress)); } catch { return done().catch(() => false); }
    for (let i = 0; i < 20; i++) { if (await done().catch(() => false)) return true; await page.waitForTimeout(250); }
    return false;
  });
  return {
    state: () => oneAtATime(async () => {
      const info = { bank: { id: bank.id, name: bank.name, checked: bank.checked }, inside: false, cards: [], moves: [] }, page = now();
      try { if (here(page) && await bank.inside(page)) Object.assign(info, { cards: await bank.cards(page), moves: await bank.moves(page), inside: true }); } catch { /* the page is changing: say nothing rather than guess */ }
      return info;
    }),
    off: (last4) => turn(last4, false),
    /** Only after the person themselves said so. */
    on: (last4) => turn(last4, true),
    show: async () => { const page = now(); if (page && !page.isClosed()) await page.bringToFront(); },
  };
}
