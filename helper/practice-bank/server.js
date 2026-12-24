// A small pretend bank, so the helper can be tried without a real account. Everything lives in memory.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const PAGE = new URL('./index.html', import.meta.url);
export function startBank({ port = 8792, idle = 5 * 60e3 } = {}) {
  const sessions = new Map(), card = { last4: '4417', balance: 12480.5, on: true };
  let n = 0;
  const moves = [];
  const charge = (merchant, amount, time) => { moves.unshift({ id: `m${++n}`, merchant, amount, time }); card.balance -= amount; };
  charge('Panadería La Espiga', 86, '9:14'); charge('Farmacia del Centro', 212, '11:40'); charge('Súper Mercado Sur', 540.3, '18:05');
  const server = createServer(async (req, res) => {
    const send = (code, body, head = {}) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...head }); res.end(JSON.stringify(body)); };
    if (req.headers.host !== `localhost:${port}`) return send(421, {});
    if (req.method === 'GET' && req.url === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY' }); return res.end(await readFile(PAGE)); }
    const id = /sid=(\w+)/.exec(req.headers.cookie || '')?.[1], alive = Date.now() - (sessions.get(id) ?? -Infinity) < idle;
    if (req.url === '/api/state') return alive ? send(200, { card, moves }) : send(401, {}); // looking does not keep the session open
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '')) return send(404, {});
    let body = '';
    for await (const x of req) { body += x; if (body.length > 2000) return send(413, {}); }
    try { body = JSON.parse(body); } catch { return send(400, {}); }
    if (req.url === '/api/login') {
      if (body.user !== 'practica' || body.pass !== 'guardian' || body.code !== '246810') return send(403, {});
      const sid = randomBytes(16).toString('hex'); sessions.set(sid, Date.now());
      return send(200, {}, { 'set-cookie': `sid=${sid}; HttpOnly; SameSite=Strict; Path=/` });
    }
    if (!alive) return send(401, {});
    sessions.set(id, Date.now());
    if (req.url === '/api/card') { card.on = body.on === true; return send(200, {}); }
    if (req.url === '/api/logout') { sessions.delete(id); return send(200, {}); }
    if (req.url === '/api/charge') {
      if (!card.on) return send(200, { refused: true });
      if (body.strange) charge('Electrónica Global', 8900, '3:12'); else charge('Café de la Esquina', 74, '13:20');
      return send(200, {});
    }
    send(404, {});
  });
  return new Promise((ok, no) => { server.on('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}
