import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { openWindow, control } from '../helper/window.js';
import { any } from '../helper/banks/any.js';

// A made-up bank with another layout: two cards, a table, an iframe, tempting wrong buttons. It proves the reader is careful, not that any real bank works.
const inner = `<main><div class="c"><p>Tarjeta de débito **** 1111</p><p>Saldo $5,200.10</p><button onclick="document.querySelector('dialog').showModal()">Bloqueo temporal</button><button onclick="window.top.bad=1">Bloquear</button><button onclick="window.top.bad=1">Transferir</button></div>
<div class="c"><p>Tarjeta de crédito terminación 2222</p><button id="b2" onclick="this.textContent=this.textContent.startsWith('Apagar')?'Encender tarjeta':'Apagar tarjeta'">Apagar tarjeta</button></div>
<dialog><p>¿Seguro?</p><button onclick="const b=document.querySelector('.c button');b.textContent='Quitar bloqueo temporal';b.onclick=null;this.closest('dialog').close()">Sí, bloquear temporalmente</button><button>Cancelar</button></dialog>
<table><tr><th>Fecha</th><th>Concepto</th><th>Monto</th></tr><tr><td>24/12/2026</td><td>OXXO CENTRO</td><td>**** 1111</td><td>-$85.00</td></tr><tr><td>24/12/2026</td><td>OXXO CENTRO</td><td>**** 1111</td><td>-$85.00</td></tr><tr><td>23 dic 2026 03:15 p.m.</td><td>LIVERPOOL</td><td>**** 2222</td><td>$1,900.00</td></tr><tr><td>22/12/2026</td><td>NOMINA</td><td>+ $9,000.00</td></tr></table></main>`;
test('a bank page nobody wrote a recipe for', { skip: !existsSync('/Applications/Google Chrome.app') && 'needs Google Chrome' }, async () => {
  process.env.GUARDIAN_HEADLESS = '1';
  const port = 8796, server = createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url === '/in' ? inner : '<button>Cerrar sesión</button><iframe src="/in" width="900" height="700"></iframe>'); }).listen(port, '127.0.0.1');
  const { browser, page } = await openWindow(`http://localhost:${port}/`), g = control(page, any({ id: 'x', name: 'X', hosts: [`localhost:${port}`] }));
  try {
    await page.frameLocator('iframe').getByText('LIVERPOOL').waitFor();
    const s = await g.state();
    assert.deepEqual(s.cards, [{ last4: '1111', kind: 'debit', balance: 5200.1, on: true }, { last4: '2222', kind: 'debit', balance: null, on: true }]);
    assert.deepEqual(s.moves.map((m) => [m.merchant, m.last4, m.amount, m.hour]), [['OXXO CENTRO', '1111', 85, null], ['OXXO CENTRO', '1111', 85, null], ['LIVERPOOL', '2222', 1900, 15]]);
    assert.equal(new Set(s.moves.map((m) => m.id)).size, 3);
    assert.equal(await g.off('2222'), true); assert.deepEqual((await g.state()).cards.map((c) => c.on), [true, false], 'only the card that was asked');
    assert.equal(await g.off('1111'), true); assert.equal(await g.off('9999'), false); assert.equal(await g.on('2222'), true);
    assert.equal(await page.evaluate(() => window.bad), undefined, 'no other button was touched');
  } finally { await browser.close(); server.close(); server.closeAllConnections(); }
});
