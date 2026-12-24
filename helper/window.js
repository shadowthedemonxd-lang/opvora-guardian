// The bank window: an ordinary Chrome window the person signs in to by themselves.
// Nothing is kept: when it closes, the session is gone. This file has no function that types, on purpose.
import { chromium } from 'playwright-core';
import { mayPress, onBank } from './rules.js';

export async function openWindow(url) {
  const browser = await chromium.launch({ channel: 'chrome', headless: process.env.GUARDIAN_HEADLESS === '1' });
  const context = await browser.newContext({ viewport: null, acceptDownloads: false });
  context.setDefaultTimeout(4000); // in an emergency, a quick "I couldn't" beats a long wait
  const page = await context.newPage();
  await page.goto(url, { timeout: 30e3 });
  return { browser, page };
}

/** One bank in one window. `bank` is a recipe from helper/banks. */
export function control(page, bank) {
  let last = Promise.resolve();
  const oneAtATime = (fn) => (last = last.then(fn, fn));
  const here = () => !page.isClosed() && onBank(page.url(), bank.hosts);
  const inside = async () => here() && bank.inside(page);

  /** Presses a button only if it is one that turns a card off, on the bank's own page. */
  async function press(button) {
    const name = (await button.getAttribute('aria-label')) || (await button.innerText());
    if (!here()) throw new Error('not on the bank page');
    if (!mayPress(name)) throw new Error('that button is not allowed');
    await button.click({ timeout: 5000 });
  }
  return {
    state: () => oneAtATime(async () => {
      const info = { bank: { id: bank.id, name: bank.name }, inside: false, cards: [], moves: [] };
      try { if (await inside()) Object.assign(info, { cards: await bank.cards(page), moves: await bank.moves(page), inside: true }); } catch { /* the page is changing: say nothing rather than guess */ }
      return info;
    }),
    /** Resolves true only if the bank's page itself ends up saying the card is off. */
    off: (last4) => oneAtATime(async () => {
      if (!(await inside())) return false;
      const isOff = async () => (await bank.cards(page)).find((c) => c.last4 === last4)?.on === false;
      if (await isOff()) return true;
      try { await bank.off(page, last4, press); } catch { return isOff().catch(() => false); }
      for (let i = 0; i < 20; i++) { if (await isOff()) return true; await page.waitForTimeout(250); }
      return false;
    }),
    show: async () => { if (!page.isClosed()) await page.bringToFront(); },
  };
}
