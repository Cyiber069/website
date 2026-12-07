// End to end test of the TikTok creator outreach tab:  node test/e2e/outreach.e2e.mjs   (exit code 0 = pass)
//
// Real pieces: the Worker (wrangler dev, test config, mock brain), the unpacked extension in Chromium (service
// worker, lib/tiktok-outreach-lane.js, content/tiktok-outreach.js, and the inbox lane with content/tiktok.js).
// Faked: https://www.tiktok.com, through context.route. The outreach pages come from test/e2e/mocks/tiktok-outreach/
// (video search, a profile with its rehydration JSON, a chat opened with ?u=<uid>); /messages without ?u= is the
// inbox mock of test/e2e/mocks/tiktok/index.html.
// It shows: search -> vet -> send posts the message once; the same creator handed out again is not messaged twice;
// the inbox lane never takes, counts or types in the outreach tab, and keeps answering in its own tab.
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
const mocks = join(here, 'mocks', 'tiktok-outreach');
const INBOX_HTML = readFileSync(join(here, 'mocks', 'tiktok', 'index.html'), 'utf8');
const SEARCH_HTML = readFileSync(join(mocks, 'search.html'), 'utf8');
const PROFILE_HTML = readFileSync(join(mocks, 'profile.html'), 'utf8');
const CHAT_HTML = readFileSync(join(mocks, 'messages.html'), 'utf8');
const JAKE_UID = '6900000000000000001';
const PROFILES = {
  'jake.rides': { id: JAKE_UID, nickname: 'Jake Rides', followers: 5200, videos: 48 },
  mia_b: { id: '6900000000000000002', nickname: 'Mia', followers: 300, videos: 12 },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let step = 0;
const pass = (what) => log(`PASS ${String(++step).padStart(2)} ${what}`);

function profilePage(handle) {
  const p = PROFILES[handle];
  const scope = p
    ? { statusCode: 0, userInfo: { user: { id: p.id, uniqueId: handle, nickname: p.nickname, privateAccount: false, secret: false, ttSeller: false, isOrganization: false, signature: 'ebike rider' }, stats: { followerCount: p.followers, videoCount: p.videos } } }
    : { statusCode: 10202 };
  const data = JSON.stringify({ __DEFAULT_SCOPE__: { 'webapp.user-detail': scope } }).replace(/</g, '\\u003c');
  const message = p ? `<a href="/messages?lang=en&u=${p.id}"><button data-e2e="message-button">Message</button></a>` : '';
  return PROFILE_HTML.replace('__DATA__', data).replace('__HANDLE__', handle).replace('__MESSAGE__', message);
}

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
    return text ? JSON.parse(text) : null;
  };
  const sql = async (query, params = []) => (await (await fetch(`${base}/api/test/sql`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sql: query, params }) })).json()).results;
  // The planner's clock: 12:30 UTC tomorrow (12:30 or 13:30 in the UK), moved on by hand.
  let clock = Date.parse(`${new Date(Date.now() + 86400_000).toISOString().slice(0, 10)}T12:30:00Z`);
  const setClock = (t) => fetch(`${base}/api/test/outreach-clock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ now: (clock = t) }) });
  await setClock(clock);

  await owner('/api/settings/pacing', { method: 'PUT', body: { settle_seconds: 1, min_reply_delay_s: 0, max_reply_delay_s: 0, typing_cps: 80, typing_seconds: 0, gap_seconds: 0 } });
  const before = await owner('/api/outreach');
  assert.equal(before.settings.enabled, false, 'outreach is off by default');
  await owner('/api/outreach/settings', { method: 'PUT', body: { enabled: true, terms: ['ebike'], per_day: 15 } });
  const { pairing_string } = await owner('/api/devices/pair-code', { body: {} });

  const extDir = mkdtempSync(join(tmpdir(), 'acx-ext-'));
  cpSync(join(root, 'extension'), extDir, { recursive: true });
  const profileDir = mkdtempSync(join(tmpdir(), 'acx-pw-'));
  tmp.push(extDir, profileDir);
  context = await chromium.launchPersistentContext(profileDir, {
    channel: 'chromium', headless: true, viewport: { width: 1200, height: 800 },
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  });
  const hits = { search: 0, profile: 0, chat: 0 };
  await context.route('https://www.tiktok.com/**', (route) => {
    const u = new URL(route.request().url());
    const page = (body) => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
    if (u.pathname.startsWith('/messages')) {
      // A business account: the first plain chat address is moved to Business Suite, like real TikTok does.
      if (u.searchParams.has('u') && !hits.bounced && u.searchParams.get('scene') !== 'business') { hits.bounced = 1; return page(`<!doctype html><script>location.replace('/business-suite/messages${u.search}&from=homepage')</script>`); }
      if (u.searchParams.has('u')) { hits.chat++; return page(CHAT_HTML); }
      return page(INBOX_HTML);
    }
    if (u.pathname.startsWith('/search')) { hits.search++; return page(SEARCH_HTML); }
    const m = /^\/@([a-z0-9._]+)$/i.exec(u.pathname);
    if (m) { hits.profile++; return page(profilePage(m[1].toLowerCase())); }
    return page('<!doctype html><title>TikTok (mock)</title>');
  });
  for (const host of ['https://web.whatsapp.com/**', 'https://mail.google.com/**']) {
    await context.route(host, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>mock</title>' }));
  }
  let [sw] = context.serviceWorkers();
  if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 20_000 });
  const extensionId = new URL(sw.url()).host;

  // The inbox mock's seeded chats are two hours old, so the inbox lane starts from a quiet inbox.
  const prep = await context.newPage();
  await prep.goto('https://www.tiktok.com/messages?lang=en');
  await prep.waitForFunction(() => window.mock && window.mock.ready);
  await prep.evaluate(() => {
    const st = window.mock.state();
    const old = new Date(Date.now() - 2 * 3600_000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    for (const c of st.convs) c.time = old;
    localStorage.setItem('mock_tiktok_state_v1', JSON.stringify(st));
  });
  await prep.close();

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.evaluate(() => chrome.storage.local.set({ auto_open_tabs: false })); // the test opens the inbox tab itself
  await popup.fill('#pairing', pairing_string);
  await popup.fill('#device-name', 'E2E laptop');
  await popup.click('#pair-btn');
  await popup.waitForSelector('#main-view:not([hidden])', { timeout: 20_000 });
  pass('paired through the popup');

  const msg = (m) => popup.evaluate((m) => new Promise((r) => chrome.runtime.sendMessage({ acx: true, ...m }, (res) => { void chrome.runtime.lastError; r(res); })), m);
  /** Move the planner's clock on 2 minutes (only while no step is being worked on) and have the outreach tab ask now. */
  const outreachTick = async () => {
    const st = await msg({ type: 'outreach', op: 'tick' });
    if (process.env.DEBUG) log('tick', JSON.stringify(st), JSON.stringify(await sql('SELECT handle, status, reason FROM tt_creators')), JSON.stringify(hits));
    if (st && !st.step) await setClock(clock + 2 * 60_000);
    return st;
  };
  const creator = async (h) => (await sql('SELECT * FROM tt_creators WHERE handle = ?', [h]))[0];
  // The outreach tab rests on a blank page between steps, so what the mock chat stored is read from another page of the site.
  const chatSent = async () => {
    const p = await context.newPage();
    await p.goto('https://www.tiktok.com/mock-store');
    const sent = await p.evaluate(() => JSON.parse(localStorage.getItem('mock_outreach_sent_v1') || '[]'));
    await p.close();
    return sent;
  };
  const until = async (label, fn, { timeout = 120_000, tick = outreachTick } = {}) => {
    const end = Date.now() + timeout;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error(`timed out waiting for: ${label}`);
      await tick();
      await sleep(700);
    }
  };
  const lanes = async () => (await msg({ type: 'lanes' })).lanes;
  const inboxLane = async () => (await lanes()).find((l) => l.id === 'tiktok:inbox');

  // ---- search -> vet -> send ------------------------------------------------------------------------------
  const sentRow = await until('Jake messaged', async () => { const r = await creator('jake.rides'); return r && ['sent', 'pending_request'].includes(r.status) ? r : null; });
  assert.equal(sentRow.status, 'pending_request', 'the mock shows the request tip');
  assert.equal(sentRow.uid, JAKE_UID);
  assert.match(sentRow.sent_text, /^Hey Jake Rides, love your videos\. I wanted to reach out about partnering up/);
  assert.ok(hits.search >= 1 && hits.profile >= 1 && hits.chat === 1, JSON.stringify(hits));
  let typed = await chatSent();
  assert.equal(typed.length, 1, 'one message typed in the chat');
  assert.equal(typed[0].text, sentRow.sent_text);
  const { tab: outTab } = await msg({ type: 'outreach', op: 'tick' });
  assert.ok(outTab, 'the outreach tab is known');
  pass(`search -> vet -> send: one message to @jake.rides (${hits.search} search, ${hits.profile} profile, ${hits.chat} chat page)`);

  // Between steps the tab rests on the extension's own page. Put it back on the chat, as in the middle of a send:
  // the inbox lane must not take it or count it.
  assert.ok(context.pages().every((p) => !p.url().includes('u=')), 'the outreach tab is parked off TikTok between steps');
  assert.ok(context.pages().some((p) => p.url().endsWith('/outreach-rest.html')), 'it rests on the page that says what it is');
  await popup.evaluate(([id, url]) => chrome.tabs.update(id, { url }), [outTab, `https://www.tiktok.com/messages?lang=en&u=${JAKE_UID}`]);
  await sleep(1500);
  await msg({ type: 'tick' });
  await sleep(1500);
  await msg({ type: 'tick' });
  await sleep(1500);
  const lane = await inboxLane();
  assert.equal(lane.tab, null, 'the inbox lane did not take the outreach tab');
  assert.equal(lane.state, 'no_tab');
  pass('inbox lane: no tab while only the outreach tab is on /messages');

  // The visit above may have landed on top of a profile check that had just started: put the tab back on it.
  const mid = await msg({ type: 'outreach', op: 'tick' });
  if (mid.step?.step === 'vet' && !mid.handed) await popup.evaluate(([id, url]) => chrome.tabs.update(id, { url }), [outTab, `https://www.tiktok.com/@${mid.step.handle}?lang=en`]);
  await until('Mia vetted and skipped', async () => (await creator('mia_b'))?.status === 'skipped');
  assert.match((await creator('mia_b')).reason, /Only 300 followers/);
  assert.ok(await creator('plain.rider'), 'a result outside the known markup is still found by its video link');
  pass('vetting: a creator under the follower floor is skipped');

  // ---- the same creator handed out again: the chat already has our message, so nothing is typed --------------
  await sql(`UPDATE tt_creators SET status = 'approved' WHERE handle = 'jake.rides'`);
  await setClock(clock + 40 * 60_000); // past the gap between messages
  await until('second send refused by the page', async () => { const r = await creator('jake.rides'); return r.status === 'skipped' ? r : null; });
  assert.equal((await creator('jake.rides')).reason, 'There is already a chat with them');
  typed = await chatSent();
  assert.equal(typed.length, 1, 'still exactly one message');
  assert.equal(hits.chat, 3); // the send, the visit above, and this refused one
  pass('handed out a second time: the page saw the earlier message and typed nothing');

  // ---- the inbox lane in its own tab ----------------------------------------------------------------------------
  const inbox = await context.newPage();
  await inbox.goto('https://www.tiktok.com/messages?lang=en');
  await inbox.waitForFunction(() => window.mock && window.mock.ready);
  const kick = async () => { await msg({ type: 'tick' }); };
  const tiktokStatus = async () => (await owner('/api/overview')).device?.status?.channels?.tiktok;
  const ready = await until('inbox ready', async () => { const s = await tiktokStatus(); return s?.state === 'ready' ? s : null; }, { tick: kick });
  assert.doesNotMatch(ready.detail || '', /tabs are open/, 'the outreach tab is not counted as a second TikTok tab');
  const inLane = await inboxLane();
  assert.ok(inLane.tab && inLane.tab !== outTab, 'the inbox lane works in its own tab');
  await inbox.evaluate(() => window.mock.receive('jake.rides', 'how much is the kit'));
  await until('inbox reply sent', async () => (await inbox.evaluate(() => window.mock.sent())).length === 1, { tick: kick });
  const reply = (await inbox.evaluate(() => window.mock.sent()))[0];
  assert.match(reply.text, /Mock reply to: how much is the kit/, 'the inbox tab only got the agent reply');
  // A few more rounds of both loops: nothing more is typed anywhere.
  for (let i = 0; i < 4; i++) { await kick(); await outreachTick(); await sleep(800); }
  assert.equal((await inbox.evaluate(() => window.mock.sent())).length, 1);
  assert.equal((await chatSent())?.length ?? 1, 1, 'the inbox lane never typed in the outreach tab');
  assert.equal((await inboxLane()).tab, inLane.tab);
  pass('inbox lane answers in its own tab; neither loop acts in the other tab');

  const errors = await sql(`SELECT kind, data FROM diagnostics WHERE channel = 'tiktok' AND kind = 'error'`);
  assert.deepEqual(errors, [], 'no page errors');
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
