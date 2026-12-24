// The Guardian helper. Runs on the person's own computer: opens their bank window, and lets the Guardian page see movements and turn a card off in it.
// npm run helper            opens the practice bank and the app
// npm run helper -- --quiet only prints the app's address
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { refuse } from './rules.js';
import { openWindow, control } from './window.js';
import { startBank } from './practice-bank/server.js';
import bank from './banks/practica.js';

export const PORT = 8791, NOTE = join(homedir(), '.opvora-guardian', 'helper.json');
const APP = process.env.GUARDIAN_APP || 'http://localhost:8788/app/', key = randomBytes(24).toString('base64url');
const rules = { port: PORT, origins: ['http://localhost:8788', 'http://127.0.0.1:8788', new URL(APP).origin], key };

const practice = await startBank();
const { browser, page } = await openWindow(bank.start);
const guardian = control(page, bank);

const server = createServer(async (req, res) => {
  const { origin } = req.headers, head = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(rules.origins.includes(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-private-network': 'true' } : {}) };
  const send = (code, body = {}) => { res.writeHead(code, head); res.end(JSON.stringify(body)); };
  if (req.method === 'OPTIONS') return send(204);
  const no = refuse(req.headers, rules);
  if (no) return send(no);
  try {
    if (req.method === 'GET' && req.url === '/state') return send(200, await guardian.state());
    if (req.method !== 'POST') return send(404);
    let body = '';
    for await (const x of req) { body += x; if (body.length > 1000) return send(413); }
    body = JSON.parse(body);
    if (req.url === '/off' && /^\d{4}$/.test(body.last4)) return send(200, { off: await guardian.off(body.last4) });
    if (req.url === '/show') { await guardian.show(); return send(200); }
    send(404); // there is no way to turn a card on, type, or move money
  } catch { if (!res.headersSent) send(200, { off: false }); }
});
async function stop() { await rm(NOTE, { force: true }); server.close(); practice.close(); await browser.close().catch(() => {}); process.exit(0); }
browser.on('disconnected', stop);
process.on('SIGINT', stop); process.on('SIGTERM', stop);
server.listen(PORT, '127.0.0.1', async () => {
  await mkdir(join(NOTE, '..'), { recursive: true, mode: 0o700 });
  await rm(NOTE, { force: true }); await writeFile(NOTE, JSON.stringify({ port: PORT, key }), { mode: 0o600 }); // so mcp.js, run by the same person, can find it
  const url = `${APP}#helper=${key}`;
  console.log(`\nBank window open. Sign in there yourself; Guardian never sees what you type.\nGuardian (this address is a key, don't share it):\n${url}\n\nCtrl+C or closing the bank window ends everything.`);
  if (!process.argv.includes('--quiet') && process.platform === 'darwin') execFile('open', [url]);
});
