// End to end test of the Paxora reader:  node test/e2e/paxora.e2e.mjs   (exit code 0 = pass)
//
// Real pieces: the Worker (wrangler dev, test config), the unpacked extension in Chromium (service worker
// with lib/paxora-lane.js and content/paxora.js). Faked: app.paxora.io, served from mocks/paxora/pages.mjs
// through context.route on the real host name. The real Paxora page was never seen, so several page
// shapes are tried. Every person here is made up.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../helpers/server.mjs';
import * as mock from './mocks/paxora/pages.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // pre-installed, found through NODE_PATH

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let step = 0;
const pass = (what) => console.log(`PASS ${String(++step).padStart(2)} ${what}`);

let server;
let context;
const tmp = [];

async function main() {
  server = await startServer();
  const base = server.url;
  const setup = await fetch(`${base}/api/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'correct horse battery' }) });
  assert.equal(setup.status, 200, 'owner setup');
  const cookie = (setup.headers.get('set-cookie') ?? '').split(';')[0];
  const owner = async (path, { method, body } = {}) => {
    const res = await fetch(`${base}${path}`, { method: method ?? (body !== undefined ? 'POST' : 'GET'), headers: { cookie, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const text = await res.text();
    assert.ok(res.ok, `${method ?? 'GET'} ${path} -> ${res.status} ${text.slice(0, 200)}`);
    return JSON.parse(text);
  };
  const sql = async (query, params = []) => (await (await fetch(`${base}/api/test/sql`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql: query, params }) })).json()).results;
  await owner('/api/settings/recovery', { method: 'PUT', body: { enabled: true } });
  const { pairing_string } = await owner('/api/devices/pair-code', { body: {} });

  const extDir = mkdtempSync(join(tmpdir(), 'acx-ext-'));
  cpSync(join(root, 'extension'), extDir, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'acx-pw-'));
  tmp.push(extDir, profile);
  context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true, viewport: { width: 1200, height: 800 }, args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`] });

  let shape = 'login';
  const opened = [];
  await context.route('https://app.paxora.io/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    opened.push(path);
    const id = path.split('/').pop();
    const body = shape === 'login' ? mock.login
      : shape === 'noMenu' ? mock.noMenu
      : path === '/dashboard/orders' ? mock.orders
      : path === '/dashboard' ? mock.overview
      : mock.cardDetail[id] ?? (id === 'co_eeee5555' ? mock.namesDetail : null) ?? (path.startsWith('/dashboard/abandoned-checkouts') ? mock[shape] : mock.overview);
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
  });
  for (const host of ['https://web.whatsapp.com/**', 'https://mail.google.com/**', 'https://www.tiktok.com/**']) {
    await context.route(host, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>mock</title>' }));
  }
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 20_000 });
  const extensionId = new URL(sw.url()).host;

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.evaluate(() => chrome.storage.local.set({ auto_open_tabs: false }));
  await popup.fill('#pairing', pairing_string);
  await popup.fill('#device-name', 'E2E laptop');
  await popup.click('#pair-btn');
  await popup.waitForSelector('#main-view:not([hidden])', { timeout: 20_000 });
  pass('paired through the popup');

  const kick = () => popup.evaluate(() => new Promise((r) => chrome.runtime.sendMessage({ acx: true, type: 'paxora', op: 'tick' }, (res) => { void chrome.runtime.lastError; r(res); })));
  const status = async () => (await owner('/api/recovery')).paxora;
  const until = async (label, fn, timeout = 60_000) => {
    const end = Date.now() + timeout;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error(`timed out waiting for: ${label} (${JSON.stringify(await status())})`);
      await kick();
      await sleep(1500);
    }
  };
  const people = () => sql(`SELECT name, first_name, email, phone_e164, country, total, currency, items, recovery_url, status FROM checkouts WHERE source = 'paxora'`);
  const by = (list, email) => list.find((r) => r.email === email);
  const reset = async (next) => { shape = next; await sql(`DELETE FROM checkouts`); };

  // ---- no tab yet ------------------------------------------------------------------------------------
  await until('no tab is reported', async () => (await status()).state === 'no_tab');
  pass('no Paxora tab: the Recovery screen says so');

  // ---- signed out --------------------------------------------------------------------------------------
  const page = await context.newPage();
  await page.goto('https://app.paxora.io/login?next=%2Fdashboard');
  await popup.bringToFront();
  const out = await until('sign in is asked for', async () => { const s = await status(); return s.state === 'logged_out' ? s : null; });
  assert.match(out.line, /sign in on the Paxora tab/);
  assert.equal((await people()).length, 0);
  pass('signed out: the owner is told to sign in, nothing is read');

  // ---- pages that are not the list are never read -------------------------------------------------------
  await reset('noMenu');
  await page.goto('https://app.paxora.io/dashboard');
  await popup.bringToFront();
  await until('no list is reported', async () => (await status()).state === 'no_page');
  assert.equal((await people()).length, 0, 'a page of buyers is not read as unfinished checkouts');
  pass('a dashboard with no list in its menu: nobody is read, the owner is told');

  // ---- shape 1: a table, found from the orders page through the menu ----------------------------------
  await reset('table');
  await page.goto('https://app.paxora.io/dashboard/orders');
  await popup.bringToFront();
  await until('the table is read', async () => { const l = await people(); return l.length >= 3 ? l : null; });
  assert.ok(!(await people()).some((r) => r.email === 'bought@example.com'), 'the orders page itself was not read');
  await reset('table');
  await page.goto('https://app.paxora.io/dashboard');
  await popup.bringToFront();
  let list = await until('the table is read', async () => { const l = await people(); return l.length >= 3 ? l : null; });
  assert.ok(new URL(page.url()).pathname.startsWith('/dashboard/abandoned-checkouts'), 'the reader opened the list from the menu');
  assert.equal(list.length, 3, `another shop's row is left out: ${JSON.stringify(list.map((r) => r.email))}`);
  const tomasz = by(list, 'tomasz@example.com');
  assert.deepEqual([tomasz.name, tomasz.first_name, tomasz.phone_e164, tomasz.country, tomasz.status], ['Tomasz Kowal', 'Tomasz', '+48600100200', 'PL', 'new']);
  assert.deepEqual([tomasz.total, tomasz.currency], ['6499.00', 'PLN']);
  assert.match(tomasz.items, /3000W Bundle/);
  assert.equal(tomasz.recovery_url, 'https://acxebikes.com/checkouts/recover/tok_tomasz_0001');
  assert.equal(by(list, 'priya@example.com').phone_e164, '+447700900511', 'a UK number written the local way, not the reference beside it');
  assert.equal(by(list, 'lena@example.com').status, 'recovered', 'someone Paxora shows as recovered is not chased');
  assert.equal(by(list, 'lena@example.com').total, '1249.00', 'a continental price');
  assert.match((await status()).line, /3 unfinished checkouts read .* 1 from another shop left out/);
  pass('table: names, numbers, countries, totals, links and who already bought');

  // ---- shape 2: cards, the number is on each person's page ---------------------------------------------
  await reset('cards');
  await page.goto('https://app.paxora.io/dashboard/abandoned-checkouts');
  await popup.bringToFront();
  list = await until('the cards are read', async () => { const l = await people(); return l.length >= 2 ? l : null; });
  assert.deepEqual([by(list, 'marco@example.com').name, by(list, 'marco@example.com').phone_e164], ['Marco Bianchi', '+393331112223']);
  assert.equal(by(list, 'aoife@example.com').phone_e164, '+353851234567');
  pass('cards: the number is fetched from each person\'s own page');

  // ---- one person on a list of cards: the page title is not their name, a picture is not another shop --------
  await reset('oneCard');
  await page.goto('https://app.paxora.io/dashboard/abandoned-checkouts');
  await popup.bringToFront();
  list = await until('the one card is read', async () => { const l = await people(); return l.length >= 1 ? l : null; });
  assert.deepEqual([list.length, list[0].name, list[0].phone_e164, list[0].status], [1, 'Marco Bianchi', '+393331112223', 'new']);
  pass('one card: their own name, still unfinished, not left out as another shop');

  // ---- shape 3: the people are only in the page data ---------------------------------------------------
  await reset('flight');
  await page.goto('https://app.paxora.io/dashboard/abandoned-checkouts');
  await popup.bringToFront();
  list = await until('the page data is read', async () => { const l = await people(); return l.length >= 2 ? l : null; });
  const jordan = by(list, 'jordan@example.com');
  assert.deepEqual([jordan.name, jordan.phone_e164, jordan.country, jordan.total, jordan.status], ['Jordan Blake', '+447700900513', 'GB', '1599.00', 'new']);
  assert.match(jordan.items, /3000W Bundle/);
  assert.equal(by(list, 'casey@example.com').status, 'recovered');
  pass('page data: people read from what Next.js wrote into the page');

  // ---- shape 4: names only, each a link ------------------------------------------------------------------
  await reset('namesOnly');
  opened.length = 0;
  await page.goto('https://app.paxora.io/dashboard/abandoned-checkouts');
  await popup.bringToFront();
  list = await until('the linked page is read', async () => { const l = await people(); return l.length >= 1 ? l : null; });
  assert.deepEqual([list[0].name, list[0].email, list[0].phone_e164], ['Robin Vale', 'robin@example.com', '+447700900515']);
  assert.ok(!opened.some((o) => /logout|resend/.test(o)), `sign out and resend links are never opened: ${opened.join(' ')}`);
  assert.ok(!(await page.evaluate(() => window.clicked)), 'no button on the page is ever clicked');
  pass('names only: each person\'s page is opened, sign out is left alone');

  // ---- another shop's list -------------------------------------------------------------------------------
  await reset('otherShop');
  await page.goto('https://app.paxora.io/dashboard/abandoned-checkouts');
  await popup.bringToFront();
  await until('the other shop is refused', async () => (await status()).state === 'wrong_store');
  assert.equal((await people()).length, 0, 'nobody from another shop is saved');
  assert.ok(!/Wrong|wrong@|900516|Lake/.test((await status()).report), 'the report holds no name, email or number');
  pass('another shop on the same account: nobody is read');

  // ---- a page the reader cannot make sense of ---------------------------------------------------------------
  await reset('unreadable');
  await page.goto('https://app.paxora.io/dashboard/abandoned-checkouts');
  await popup.bringToFront();
  const lost = await until('the unreadable list is reported', async () => { const s = await status(); return s.state === 'unread' ? s : null; });
  const report = JSON.parse(lost.report);
  assert.equal(report.shape.counts.trs, 2);
  assert.ok(!/Visitor/.test(lost.report), 'the report hides every letter of the page text');
  pass('unreadable list: the owner gets a report with the shape of the page and no customer text');

  console.log('\nALL PASSED');
}

let code = 0;
try {
  await main();
} catch (err) {
  code = 1;
  console.error('\nFAILED:', err?.stack || err);
} finally {
  try { if (context) await context.close(); } catch { /* ignore */ }
  try { if (server) await server.stop(); } catch { /* ignore */ }
  for (const d of tmp) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ } }
}
process.exit(code);
