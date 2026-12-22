// End to end test of Jarvis, the voice on the dashboard: node test/e2e/jarvis.e2e.mjs   (exit code 0 = pass)
// The microphone and the voice are stand ins (window.__say plays what the owner says, window.__spoken is what
// Jarvis said out loud). Checked: it sleeps until its name, the morning routine reads the customers with money
// back first, a dictated reply is read back and goes out only after "send it", exactly once, a no sends nothing,
// it never listens while it talks, it moves the dashboard, and ACX Details can borrow the microphone.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startServer } from '../helpers/server.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pass = (m) => console.log(`PASS  ${m}`);
let server, browser;

function fakes() {
  window.__spoken = []; window.__overlap = false; window.__live = null; window.__talking = false;
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { if (window.__talking) window.__overlap = true; if (window.__live) window.__live.abort(); window.__live = this; }
    stop() { this.abort(); }
    abort() { if (window.__live === this) window.__live = null; setTimeout(() => this.onend?.(), 0); }
  };
  window.__say = (t) => { const r = window.__live; if (!r) return false; const res = Object.assign([{ transcript: t }], { isFinal: true }); r.onresult({ resultIndex: 0, results: [res] }); return true; };
  const synth = { getVoices: () => [], cancel() { window.__talking = false; }, speak(u) { window.__talking = true; window.__spoken.push(u.text); setTimeout(() => { window.__talking = false; u.onend?.(); }, 15); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
}

async function main() {
  server = await startServer();
  const base = server.url;
  const setup = await fetch(`${base}/api/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'correct horse battery' }) });
  const cookie = (setup.headers.get('set-cookie') ?? '').split(';')[0];
  const api = async (path, body, token, method) => {
    const res = await fetch(`${base}${path}`, { method: method ?? (body ? 'POST' : 'GET'), headers: { ...(token ? { authorization: `Bearer ${token}` } : { cookie, origin: base }), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const text = await res.text();
    if (!res.ok) throw new Error(`${path} ${res.status} ${text.slice(0, 200)}`);
    return path.endsWith('/inbound') ? null : JSON.parse(text);
  };
  await api('/api/settings/channels', { whatsapp: { mode: 'auto' }, gmail: { mode: 'auto' }, tiktok: { mode: 'auto' } }, null, 'PUT');
  const { code } = await api('/api/devices/pair-code', { person: 'Adrian' });
  const { token } = await fetch(`${base}/api/agent/pair`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, name: 'Test laptop' }) }).then((r) => r.json());
  const write = (n, name, body) => api('/api/agent/inbound', { channel: 'whatsapp', thread: { external_id: `4470000000${n}@c.us`, title: name, contact: { name } }, messages: [{ external_id: `m${n}`, direction: 'in', body }] }, token);
  await write('01', 'Jake', 'unknown-question about my cracked frame');
  await write('02', 'Mia', 'I want a refund or I will do a chargeback');
  const outbox = async () => (await api('/api/test/sql', { sql: "SELECT parts, status FROM outbox WHERE source = 'urgent' ORDER BY created_at" })).results;
  await api('/api/test/bust', {});

  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addCookies([{ name: cookie.slice(0, cookie.indexOf('=')), value: cookie.slice(cookie.indexOf('=') + 1), url: base }]);
  await context.addInitScript(fakes);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.click('[data-j="main"]');
  const stateIs = (s) => page.waitForSelector(`.jarvis[data-state="${s}"]`, { timeout: 15_000 });
  const heard = () => page.evaluate(() => window.__spoken.splice(0).join(' '));
  const say = async (t) => { await stateIs('listening'); assert.ok(await page.evaluate((x) => window.__say(x), t), 'the microphone is on'); await page.waitForFunction(() => window.__spoken.length, null, { timeout: 15_000 }); await stateIs('listening'); return heard(); };
  await stateIs('listening'); await heard();

  let out = await say('can you check my morning routine');
  assert.match(out, /2 customers need you\. 1 is about money back\..*Mia on WhatsApp.*chargeback/s, out);
  pass('morning routine: the numbers, then money back first');
  out = await say('next');
  assert.match(out, /Jake on WhatsApp.*cracked frame/s, out);
  out = await say('Yeah just respond to them with this');
  assert.match(out, /what should I say/i);
  out = await say('we will send a new frame bracket on Monday');
  assert.match(out, /To Jake.*new frame bracket on Monday.*Shall I send it/s, out);
  assert.equal((await outbox()).length, 0, 'nothing goes out before the yes');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  out = await say("no don't send it");
  assert.equal((await outbox()).length, 0, 'a no sends nothing');
  await say('tell them we will send a new bracket on Tuesday');
  out = await say('yes send it');
  assert.match(out, /Sent to Jake.*That is everyone/s, out);
  await page.evaluate(() => window.__say('send it')); await sleep(2500); await heard();
  let sent = await outbox();
  assert.equal(sent.length, 1, 'sent once'); assert.match(sent[0].parts, /new bracket on Tuesday/); assert.equal(sent[0].status, 'pending');
  pass('a reply is read back, a no sends nothing, a yes sends it once');

  out = await say('how many bikes fit a two thousand watt kit');
  assert.match(out, /Mock answer/, out);
  out = await say('open the inbox');
  assert.match(out, /Opening the Inbox/); assert.match(page.url(), /#\/inbox$/);
  pass('questions go to ACX Details, "open the inbox" opens it');

  out = await say('go to ACX details'); await page.click('#ask-mic'); await stateIs('held');
  await page.evaluate(() => window.__say('typed by voice'));
  assert.equal(await page.inputValue('#ask-in'), 'typed by voice');
  await page.click('#ask-mic'); await stateIs('listening');
  pass('ACX Details borrows the microphone and gives it back');

  await page.evaluate(() => window.__say("that's all")); await stateIs('asleep'); await heard();
  await page.evaluate(() => window.__say('tell them it is fine send it')); await sleep(2000);
  assert.equal(await heard(), '', 'asleep: it ignores the room');
  await page.evaluate(() => window.__say('hey Jarvis check my urgent messages'));
  await stateIs('listening'); out = await heard();
  assert.match(out, /1 customer needs you.*Mia/s, out);
  await context.grantPermissions(['microphone'], { origin: base });
  await page.reload(); await stateIs('asleep');
  assert.ok(await page.evaluate(() => Boolean(window.__live)), 'after a reload it listens with no click');
  assert.equal(await page.evaluate(() => window.__overlap), false, 'it never listens while it talks');
  assert.deepEqual(errors, []);
  pass('asleep it ignores the room, its name wakes it, a reload needs no press');
}

main().then(() => { console.log('ALL PASSED'); }, (err) => { console.error('FAIL', err); process.exitCode = 1; }).finally(async () => { await browser?.close(); await server?.stop(); });
