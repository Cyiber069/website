// End to end test of the TikTok comments tab:  node test/e2e/comments.e2e.mjs   (exit code 0 = pass)
//
// Real pieces: the Worker (wrangler dev, test config, mock brain), the unpacked extension in Chromium
// (service worker with lib/tiktok-comments-lane.js, core.js, tiktok-comments.js and its MAIN world bridge).
// Faked: TikTok Studio's comments page, served from test/e2e/mocks/tiktok-studio/comment.html through
// context.route on the real host name.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../helpers/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // pre-installed, found through NODE_PATH

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const STUDIO_HTML = readFileSync(join(here, 'mocks', 'tiktok-studio', 'comment.html'), 'utf8');
const QUESTION = '7500000000000000001';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let step = 0;
const pass = (what) => log(`PASS ${String(++step).padStart(2)} ${what}`);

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
    const res = await fetch(`${base}${path}`, {
      method: method ?? (body !== undefined ? 'POST' : 'GET'),
      headers: { cookie, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    assert.ok(res.ok, `${method ?? 'GET'} ${path} -> ${res.status} ${text.slice(0, 200)}`);
    return JSON.parse(text);
  };
  const sql = async (query, params = []) => {
    const res = await fetch(`${base}/api/test/sql`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql: query, params }) });
    return (await res.json()).results;
  };
  await owner('/api/agent-toggle', { body: { enabled: true } });
  const { pairing_string } = await owner('/api/devices/pair-code', { body: {} });

  const extDir = mkdtempSync(join(tmpdir(), 'acx-ext-'));
  cpSync(join(root, 'extension'), extDir, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'acx-pw-'));
  tmp.push(extDir, profile);
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1200, height: 800 },
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  });
  await context.route('https://www.tiktok.com/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: path.startsWith('/tiktokstudio/comment') ? STUDIO_HTML : '<!doctype html><title>TikTok (mock)</title>' });
  });
  for (const host of ['https://web.whatsapp.com/**', 'https://mail.google.com/**']) {
    await context.route(host, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>mock</title>' }));
  }
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 20_000 });
  const extensionId = new URL(sw.url()).host;

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.evaluate(() => chrome.storage.local.set({ auto_open_tabs: false })); // no inbox tabs: only the comments tab may open
  await popup.fill('#pairing', pairing_string);
  await popup.fill('#device-name', 'E2E laptop');
  await popup.click('#pair-btn');
  await popup.waitForSelector('#main-view:not([hidden])', { timeout: 20_000 });
  pass('paired through the popup');

  const send = (msg) => popup.evaluate((m) => new Promise((r) => chrome.runtime.sendMessage({ acx: true, ...m }, (res) => { void chrome.runtime.lastError; r(res); })), msg);
  const kick = () => send({ type: 'comments', op: 'tick' });
  const studioTabs = () => popup.evaluate(() => chrome.tabs.query({ url: 'https://www.tiktok.com/tiktokstudio/*' }));
  const until = async (label, fn, timeout = 90_000) => {
    const end = Date.now() + timeout;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error(`timed out waiting for: ${label}`);
      await kick();
      await sleep(1000);
    }
  };

  // The comments page, opened by the test: a tab the extension opens itself is not routed to the mock
  // (so auto_open_tabs stays off and the lane uses this one, as it would the owner's).
  const page = await context.newPage();
  await page.goto('https://www.tiktok.com/tiktokstudio/comment?lang=en');
  await page.waitForFunction(() => window.mock && window.mock.ready);
  await popup.bringToFront(); // the comments tab works in the background, as on the owner's laptop
  const [tab] = await studioTabs();

  // ---- off by default: the page is open but nothing is read or posted ---------------------------------
  for (let i = 0; i < 3; i++) { await kick(); await sleep(800); }
  assert.equal((await owner('/api/comments')).settings.enabled, false);
  assert.equal((await sql('SELECT COUNT(*) AS n FROM tt_comments'))[0].n, 0, 'nothing read while off');
  pass('off by default: the comments page is left alone');

  // ---- switched on: the question gets its reply, nothing else does ------------------------------------------
  await owner('/api/comments/settings', { method: 'PUT', body: { enabled: true } });
  const posted = await until('the question is answered', async () => { const p = await page.evaluate(() => window.mock.posted()); return p.length ? p : null; });
  assert.equal((await studioTabs()).length, 1, 'the open comments page was used, no second tab');
  const [row] = await sql('SELECT * FROM tt_comments WHERE id = ?', [QUESTION]);
  assert.equal(posted[0].commentId, QUESTION, 'the reply went under the question');
  assert.equal(posted[0].text, row.reply, 'the reply typed is the one the server wrote');
  assert.ok(row.reply.length <= 150 && !/@|https?:|—|–/.test(row.reply), row.reply);
  await until('the result is recorded', async () => (await sql('SELECT status FROM tt_comments WHERE id = ?', [QUESTION]))[0]?.status === 'posted');
  pass(`question answered in the page: "${posted[0].text}"`);

  const rows = Object.fromEntries((await sql('SELECT id, status, reason, kind FROM tt_comments')).map((r) => [r.id.slice(-1), r]));
  assert.equal(Object.keys(rows).length, 7, 'every comment on screen was reported with its fiber id');
  assert.equal(rows['2'].status, 'skipped', 'chit chat is skipped');
  assert.equal(rows['3'].reason, 'praise', 'praise is skipped');
  assert.equal(rows['4'].reason, 'own', 'our own comment is skipped');
  assert.equal(rows['5'].reason, 'already_replied', 'a comment we answered is skipped');
  for (let i = 0; i < 4; i++) { await kick(); await sleep(1500); }
  assert.equal((await page.evaluate(() => window.mock.posted())).length, 1, 'one reply only: chit chat and the rest get nothing');
  pass('chit chat, praise, our own comment and an answered one get no reply');

  // ---- the inbox lane never takes the comments tab ------------------------------------------------------
  const lanes = (await send({ type: 'lanes' })).lanes;
  const inbox = lanes.find((l) => l.id === 'tiktok:inbox');
  assert.ok(inbox, JSON.stringify(lanes));
  assert.notEqual(inbox.tab, tab.id, 'the TikTok inbox lane did not adopt the comments tab');
  assert.equal(inbox.tab, null, 'the TikTok inbox lane has no tab at all');
  pass('the TikTok inbox lane does not adopt the comments tab');

  const view = await owner('/api/comments');
  assert.equal(view.today.replied, 1);
  assert.equal(view.tab.state, 'ready');
  const errors = await sql(`SELECT kind, data FROM diagnostics WHERE kind IN ('error', 'selector_miss', 'dom_snapshot')`);
  assert.deepEqual(errors, [], 'no errors, selector misses or page census');
  pass('dashboard numbers and tab state, no diagnostics');
  log('ALL PASSED');
}

let code = 0;
try {
  await main();
} catch (err) {
  code = 1;
  console.error('FAIL', err);
  if (server) console.error('--- server log tail ---\n' + server.logs().slice(-1500));
} finally {
  try { if (context) await context.close(); } catch { /* ignore */ }
  try { if (server) await server.stop(); } catch { /* ignore */ }
  for (const dir of tmp) { try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }
}
process.exit(code);
