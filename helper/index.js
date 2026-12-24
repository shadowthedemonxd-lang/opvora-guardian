// The Guardian helper. Runs on the person's own computer: opens their bank windows, watches them, and turns a card off when something is clearly wrong or the person says so.
// npm run helper            opens the practice bank and the app. Real banks are opened from the app, under Accounts.
// npm run helper -- --quiet only prints the app's address
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { refuse, onBank } from './rules.js';
import { openWindow, openBank, pageOf, control } from './window.js';
import { startWatch } from './watch.js';
import { startBank } from './practice-bank/server.js';
import { banks } from './banks/index.js';

export const PORT = 8791, NOTE = join(homedir(), '.opvora-guardian', 'helper.json');
const APP = process.env.GUARDIAN_APP || 'http://localhost:8788/app/', key = randomBytes(24).toString('base64url'), quiet = process.argv.includes('--quiet');
const rules = { port: PORT, origins: ['http://localhost:8788', 'http://127.0.0.1:8788', new URL(APP).origin], key };

let told = {}, lastVisit = 0;
/** A notice on the Mac when Guardian acted and its page is closed. No amounts or shops: it can appear on a locked screen. */
function notify(c) {
  if (process.platform !== 'darwin' || process.env.GUARDIAN_HEADLESS === '1' || c.night || Date.now() - lastVisit < 10e3) return;
  const es = told.lang === 'es', text = c.status === 'off' ? (es ? 'Apagué tu tarjeta. Abre Guardian para ver por qué.' : 'I turned your card off. Open Guardian to see why.') : (es ? 'Algo raro pasó y no pude apagar tu tarjeta. Apágala tú ahora.' : 'Something strange happened and I could not turn your card off. Do it yourself now.');
  execFile('osascript', ['-e', 'on run a', '-e', 'display notification (item 1 of a) with title "Guardian" sound name "Glass"', '-e', 'end run', text], () => {});
}

const practice = await startBank();
const { browser, context } = await openWindow(banks.practica.start);
const desks = new Map();
function desk(bank) {
  if (!desks.has(bank.id)) { const guardian = control(pageOf(context, bank), bank), watch = startWatch(guardian, { onAct: notify }); watch.tell(told); desks.set(bank.id, { guardian, watch }); }
  return desks.get(bank.id);
}
desk(banks.practica);

const actions = {
  '/off': async ({ bank, last4 }) => turn(bank, last4, 'off'),
  '/on': async ({ bank, last4 }) => turn(bank, last4, 'on'), // the page asks for this only when the person says so; mcp.js, which an AI uses, has no such tool
  '/answer': async ({ bank, id, by }) => { const d = desks.get(bank); if (!d || !['yes', 'no', 'nobody'].includes(by)) return null; const r = await d.watch.answer(String(id), by); await d.watch.refresh(); return r; },
  '/told': async (body) => { told = body; for (const d of desks.values()) d.watch.tell(body); return {}; },
  '/show': async ({ bank }) => { await (desks.get(bank) || desks.get('practica')).guardian.show(); return {}; },
  '/close': async ({ bank }) => { const d = desks.get(bank); if (!d) return null; d.watch.stop(); desks.delete(bank); for (const p of context.pages()) if (onBank(p.url(), banks[bank].hosts)) { if (context.pages().length === 1) await p.goto('about:blank'); else await p.close(); } return {}; },
  '/open': async ({ bank }) => { if (!Object.hasOwn(banks, bank)) return null; if (!pageOf(context, banks[bank])()) await openBank(context, banks[bank]); await desk(banks[bank]).guardian.show(); return {}; },
};
async function turn(bank, last4, how) {
  const d = desks.get(bank);
  if (!d || !/^\d{4}$/.test(last4)) return null;
  const done = await d.guardian[how](last4); await d.watch.refresh();
  return { [how]: done };
}

const server = createServer(async (req, res) => {
  const { origin } = req.headers, head = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(rules.origins.includes(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-private-network': 'true' } : {}) };
  const send = (code, body = {}) => { res.writeHead(code, head); res.end(JSON.stringify(body)); };
  if (req.method === 'OPTIONS') return send(204);
  const no = refuse(req.headers, rules);
  if (no) return send(no);
  try {
    if (req.method === 'GET' && req.url === '/state') { if (origin || req.headers['sec-fetch-site']) lastVisit = Date.now(); return send(200, { can: Object.values(banks).map(({ id, name, checked }) => ({ id, name, checked })), banks: [...desks.values()].map((d) => d.watch.state()).filter((s) => s.bank) }); }
    if (req.method !== 'POST' || !Object.hasOwn(actions, req.url)) return send(404); // there is no way to type or to move money
    let body = '';
    for await (const x of req) { body += x; if (body.length > 20000) return send(413); }
    const out = await actions[req.url](JSON.parse(body));
    send(out ? 200 : 400, out ?? {});
  } catch { if (!res.headersSent) send(200, { off: false, on: false }); }
});
async function stop() { for (const d of desks.values()) d.watch.stop(); await rm(NOTE, { force: true }); server.close(); practice.close(); await browser.close().catch(() => {}); process.exit(0); }
browser.on('disconnected', stop);
process.on('unhandledRejection', (err) => console.error('Guardian keeps watching after:', String(err?.message || err).split('\n')[0])); // one odd page must not end the night
process.on('SIGINT', stop); process.on('SIGTERM', stop);
server.listen(PORT, '127.0.0.1', async () => {
  await mkdir(join(NOTE, '..'), { recursive: true, mode: 0o700 });
  await rm(NOTE, { force: true }); await writeFile(NOTE, JSON.stringify({ port: PORT, key }), { mode: 0o600 }); // so mcp.js, run by the same person, can find it
  const url = `${APP}#helper=${key}`;
  console.log(`\nBank window open. Sign in there yourself; Guardian never sees what you type.\nGuardian (this address is a key, don't share it):\n${url}\n\nCtrl+C or closing the bank window ends everything.`);
  if (!quiet && process.platform === 'darwin') execFile('open', [url]);
});
