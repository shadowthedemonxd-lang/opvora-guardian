// npm run helper:look -- https://the-bank
// To find out whether a bank's website has a "turn card off" button. The person opens their own bank, signs in, goes to their cards and presses Enter here.
// Prints button names with every number hidden. Presses nothing, saves nothing, sends nothing.
import { createInterface } from 'node:readline/promises';
import { masked, mayPress } from './rules.js';
import { openWindow } from './window.js';

const url = process.argv[2];
if (!/^https:\/\//.test(url || '')) { console.error('Give the bank’s address: npm run helper:look -- https://www.bbva.mx'); process.exit(1); }
const { browser, page } = await openWindow(url), ask = createInterface({ input: process.stdin, output: process.stdout });
browser.on('disconnected', () => process.exit(0));
while ((await ask.question('\nSign in yourself, open the page of your card, then press Enter here (q to finish): ')).trim() !== 'q') {
  const names = new Set();
  for (const p of page.context().pages()) for (const frame of p.frames()) {
    for (const s of await frame.locator('button:visible, a:visible, [role=button]:visible, [role=switch]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.innerText)).catch(() => [])) if (s?.trim()) names.add(s);
  }
  for (const s of names) console.log(mayPress(s) ? `>>> ${masked(s)}   <- this could be it` : `    ${masked(s)}`);
}
await browser.close();
