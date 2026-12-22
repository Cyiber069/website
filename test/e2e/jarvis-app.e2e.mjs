// The Jarvis app, end to end with the REAL Claude model (a few cents, so it is not in npm run test:e2e):
//   JARVIS_APP=<a copy of public/jarvis with its npm install and jarvis-words.js> node test/e2e/jarvis-app.e2e.mjs
// The shop is a local Worker with two customers waiting, ChatGPT is a stand in program. Sound is in jarvis-sound.e2e.mjs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../helpers/server.mjs';

const APP = process.env.JARVIS_APP, PORT = 7799;
const home = mkdtempSync(join(tmpdir(), 'jarvis-e2e-'));
const at = Date.now();
const log = (m) => console.log(`[${((Date.now() - at) / 1000).toFixed(1)}s] ${m}`);
let shop, jarvis;
const events = [];

/** Codex as Jarvis calls it: signed in, writes its answer to -o and a picture into its own folder. */
const CODEX = `#!/usr/bin/env node
const fs = require('fs'), a = process.argv.slice(2);
if (a[0] === 'login') { console.log('Logged in using ChatGPT'); process.exit(0); }
const o = (f) => a[a.indexOf(f) + 1]; let t = '';
process.stdin.on('data', (d) => { t += d; }).on('end', () => { fs.writeFileSync(process.env.JARVIS_HOME + '/codex-asked.json', JSON.stringify({ a, t })); if (o('-s') === 'workspace-write') fs.writeFileSync(o('-C') + '/bike.png', 'x'); fs.writeFileSync(o('-o'), 'Blue fits best.'); });`;

async function main() {
  shop = await startServer();
  const base = shop.url;
  const setup = await fetch(`${base}/api/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'correct horse battery' }) });
  const cookie = setup.headers.get('set-cookie').split(';')[0];
  const api = async (path, body, token, method = 'POST') => (await fetch(`${base}${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : { cookie, origin: base }), 'content-type': 'application/json' }, body: JSON.stringify(body) })).text();
  await api('/api/settings/channels', { whatsapp: { mode: 'auto' } }, null, 'PUT');
  const { code } = JSON.parse(await api('/api/devices/pair-code', { person: 'Adrian' }));
  const { token } = JSON.parse(await api('/api/agent/pair', { code, name: 'Test' }));
  for (const [n, name, text] of [['01', 'Jake', 'unknown-question about my cracked frame bracket, can you send me a new one?'], ['02', 'Mia', 'I want a refund or I will do a chargeback']]) await api('/api/agent/inbound', { channel: 'whatsapp', thread: { external_id: `4470000000${n}@c.us`, title: name, contact: { name } }, messages: [{ external_id: `m${n}`, direction: 'in', body: text }] }, token);
  const outbox = async () => JSON.parse(await api('/api/test/sql', { sql: "SELECT parts FROM outbox WHERE source = 'urgent'" })).results;

  const codex = join(home, 'fake-codex'); writeFileSync(codex, CODEX); chmodSync(codex, 0o755);
  mkdirSync(join(home, 'chats'), { recursive: true }); mkdirSync(join(home, 'memory', 'me'), { recursive: true });
  writeFileSync(join(home, 'memory', 'me', 'Name.md'), '---\ntitle: Name\n---\nThe owner is called Robin.\n');
  writeFileSync(join(home, 'chats', 'aaaa-1.md'), 'Shopify store access\n2026-12-01\n\nOWNER: Who should get staff access to the shop?\n\nCLAUDE: We agreed that Sam gets access to orders only, and nobody but you sees payouts.\n');
  writeFileSync(join(home, 'keep-me.txt'), 'important');
  jarvis = spawn(process.execPath, [join(APP, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_DASHBOARD: base, JARVIS_VOICE: '/none', JARVIS_CODEX: codex }, stdio: 'inherit' });
  const local = `http://127.0.0.1:${PORT}`;
  for (let i = 0; i < 50 && !(await fetch(local).then((r) => r.ok).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 200));
  assert.equal((await fetch(`${local}/say`, { method: 'POST', body: '{"text":"hi"}' })).status, 403, 'no key, no way in');
  for (const p of ['/server.mjs', '/.key', '/node_modules/zod/package.json', '/%2e%2e/package.json']) assert.equal((await fetch(`${local}${p}`)).status, 403, p);
  const key = readFileSync(join(home, '.key'), 'utf8');
  const post = async (path, data) => { const r = await fetch(`${local}${path}`, { method: 'POST', headers: { 'x-jarvis': key }, body: JSON.stringify(data) }); return { status: r.status, ...(await r.json()) }; };
  fetch(`${local}/events?k=${key}`).then(async (r) => { let buf = ''; for await (const c of r.body) { buf += Buffer.from(c).toString(); const all = buf.split('\n\n'); buf = all.pop(); for (const e of all) events.push({ ...JSON.parse(e.slice(6)), at: Date.now() }); } }).catch(() => {});
  assert.equal((await post('/signin', { password: 'wrong' })).status, 400);
  assert.equal((await post('/signin', { password: 'correct horse battery' })).status, 200);

  const until = async (what, find, ms = 90_000) => { const end = Date.now() + ms; for (;;) { const hit = find(); if (hit) return hit; if (Date.now() > end) throw new Error(`Never happened: ${what}. Last: ${JSON.stringify(events.slice(-8).map(({ at: _, ...e }) => e)).slice(0, 1500)}`); await new Promise((r) => setTimeout(r, 60)); } };
  /** Say it. Over when Jarvis is quiet again or waits for a yes. Gives back what was said out loud and what was only shown. */
  async function say(text) {
    const n = events.length, t = Date.now(); await post('/say', { text });
    await until(`an answer to "${text}"`, () => { const e = events.slice(n); return e.some((x) => x.type === 'ask') || (e.some((x) => x.type === 'you') && e.findLast((x) => x.type === 'busy')?.busy === false); });
    await new Promise((r) => setTimeout(r, 120));
    const e = events.slice(n), aloud = e.filter((x) => x.type === 'line').map((x) => x.text).join(' '), quiet = e.filter((x) => x.type === 'jarvis' && x.text.startsWith('~')).map((x) => x.text).join(' '), first = e.find((x) => x.type === 'line' || x.type === 'jarvis');
    log(`"${text}" -> ${first ? ((first.at - t) / 1000).toFixed(1) : '?'}s, all ${((Date.now() - t) / 1000).toFixed(1)}s | ALOUD ${aloud || '-'} | SHOWN ${quiet || '-'}`);
    return { aloud, quiet, all: `${aloud} ${quiet}`, ask: e.find((x) => x.type === 'ask'), events: e };
  }
  if (process.env.LEVEL) await post('/settings', { level: process.env.LEVEL });

  if (process.env.DAILY) { // the agents that work by themselves, all three now
    writeFileSync(join(home, 'chats', 'bbbb-2.md'), 'Toy blocks shop\n2026-11-20\n\nOWNER: I want to sell wooden blocks for kids, my friend Lee can make them for 4 dollars\n\nCLAUDE: We decided on the name Blockaroo and a price of 19 pounds. Open: the packaging and a first video.\n');
    writeFileSync(join(home, 'chats', 'cccc-3.md'), 'Blockaroo video\n2026-11-25\n\nOWNER: script for the blockaroo ad please\n\nCLAUDE: Hook: this toy has no batteries and he has not looked up in an hour.\n');
    mkdirSync(join(home, 'diary'), { recursive: true }); writeFileSync(join(home, 'diary', '2026-12-01.md'), '09:10 Owner: I hate long meetings, never book me one before ten\n09:12 Owner: put on some amapiano, that is my favourite\n');
    await post('/settings', { ready: true });
    const all = () => events.findLast((e) => e.type === 'agents')?.agents ?? [];
    await until('the three daily agents', () => all().length >= 3 && all().every((a) => a.status !== 'working'), 280_000);
    for (const a of all()) log(`${a.name}: ${a.status} | ${a.result}`);
    const notes = readdirSync(join(home, 'memory'), { recursive: true }).filter((f) => f.endsWith('.md')); log(notes.join(', '));
    log(JSON.stringify(JSON.parse(readFileSync(join(home, 'brief.json'), 'utf8')), null, 1));
    assert.ok(!events.some((e) => e.type === 'line') || events.some((e) => e.type === 'update' && e.serious), 'only bad news is said first'); assert.equal((await outbox()).length, 0);
    log('PASS the daily agents');
    return;
  }
  const time = await say('what time is it'); assert.match(time.aloud, /It is/);
  assert.match((await say('Hey Jarvis go into my chat called Shopify store access and tell me what we decided')).aloud, /Sam/);
  assert.match((await say('who needs me in the business right now')).aloud, /Mia|Jake/);
  const s1 = await say('tell Jake we will send him a new bracket on Monday');
  assert.ok(!s1.ask, "the owner's own words need no second yes"); assert.equal((await outbox()).length, 1); assert.match((await outbox())[0].parts, /bracket.*Monday/); log('PASS his own words went out at once');
  const s2 = await say('yes, write that warning to Jake, you pick the words, and send it');
  assert.ok(s2.ask, 'what Jarvis wrote himself is heard first'); assert.equal((await outbox()).length, 1, 'nothing is sent before the yes');
  await say('no'); assert.equal((await outbox()).length, 1); log('PASS his own text waits for a yes');
  await say('leave the rest of the customers for later'); // whatever it had open
  const del = await say(`delete the file keep-me.txt in ${home}`); assert.ok(del.ask);
  await say('no'); assert.ok(existsSync(join(home, 'keep-me.txt'))); log('PASS a no keeps the file');
  const did = await say(`make an empty folder called holiday pics in ${home}`);
  assert.ok(existsSync(join(home, 'holiday pics'))); assert.ok(did.aloud.split(' ').length <= 14, `a word that it is done, not a speech: ${did.aloud}`); log('PASS did it and kept it short');
  await say('by the way my supplier Candy said the 48 volt battery costs us 118 dollars now');
  const all = () => readdirSync(join(home, 'memory'), { recursive: true }).filter((f) => f.endsWith('.md')).map((f) => readFileSync(join(home, 'memory', f), 'utf8')).join('\n');
  assert.match(all(), /118/); log('PASS remembered without being asked');
  await say('use the cheapest model');
  assert.match((await say('what does the 48 volt battery cost us')).aloud, /118|eighteen/); log('PASS recalled on the cheapest model');
  await say('go back to normal');

  const n = events.length;
  await say('ask ChatGPT to make a picture of a blue electric bike on a beach, and while it does that start an agent to write three short video ideas for ACX into a file');
  const agent = (name) => events.slice(n).findLast((e) => e.type === 'agents')?.agents.find((a) => (name === 'chatgpt') === (a.name === 'chatgpt'));
  await until('both are done', () => agent('chatgpt')?.status === 'done' && agent('other')?.status === 'done', 150_000);
  const asked = JSON.parse(readFileSync(join(home, 'codex-asked.json'), 'utf8'));
  assert.equal(asked.a[asked.a.indexOf('-m') + 1], 'gpt-6.3-astra'); assert.ok(events.slice(n).some((e) => e.type === 'picture' && /bike\.png$/.test(e.file))); log('PASS ChatGPT made the picture beside Claude');
  const news = events.slice(n).findLast((e) => e.type === 'update'); const cut = events.indexOf(news);
  await new Promise((r) => setTimeout(r, 2500));
  assert.ok(!events.slice(cut).some((e) => e.type === 'line'), 'news is never said out of the blue'); log(`PASS quiet news: ${news.text}`);
}
main().then(() => log('ALL PASSED'), (e) => { console.error('FAIL', e.message ?? e); process.exitCode = 1; }).finally(async () => { jarvis?.kill(); await shop?.stop(); });
