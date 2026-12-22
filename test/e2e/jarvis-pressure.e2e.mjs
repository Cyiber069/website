// Jarvis under pressure, with the REAL Claude model: many things at once, cut off in the middle, helpers and Claude killed, nonsense
// requests. He must stay on, answer the next question and never say an error out loud twice.
//   JARVIS_APP=<copy with npm install> JARVIS_VOICE=<voice files> node test/e2e/jarvis-pressure.e2e.mjs
import assert from 'node:assert/strict';
import { execSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = mkdtempSync(join(tmpdir(), 'jarvis-e2e-')), PORT = 7792, U = `http://127.0.0.1:${PORT}`, events = [];
const jarvis = spawn(process.execPath, [join(process.env.JARVIS_APP, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_VOICE: process.env.JARVIS_VOICE, JARVIS_DOWNLOADS: home, JARVIS_DASHBOARD: 'http://127.0.0.1:9' }, stdio: ['ignore', 'inherit', 'pipe'] });
let errors = ''; jarvis.stderr.on('data', (d) => { errors += d; }); let dead = null; jarvis.on('exit', (c) => { dead = c; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, find, ms = 45_000) => { const end = Date.now() + ms; for (;;) { const hit = find(); if (hit) return hit; if (dead !== null) throw new Error(`Jarvis went off (${dead}) while: ${what}\n${errors.slice(-800)}`); if (Date.now() > end) throw new Error(`Never happened: ${what}. ${JSON.stringify(events.filter((e) => e.type !== 'words').slice(-8)).slice(0, 1200)}`); await wait(80); } };
const kids = (re) => execSync(`ps -eo pid,ppid,args | awk '$2==${jarvis.pid}'`, { encoding: 'utf8' }).split('\n').filter((l) => re.test(l)).map((l) => Number(l.trim().split(/\s+/)[0]));
async function main() {
  for (let i = 0; i < 80 && !(await fetch(U).then((r) => r.ok).catch(() => false)); i++) await wait(200);
  const key = readFileSync(join(home, '.key'), 'utf8'), h = { 'x-jarvis': key };
  fetch(`${U}/events?k=${key}`).then(async (r) => { let buf = ''; for await (const c of r.body) { buf += Buffer.from(c).toString(); const all = buf.split('\n\n'); buf = all.pop(); for (const e of all) events.push(JSON.parse(e.slice(6))); } }).catch(() => {});
  const post = (path, data) => fetch(`${U}${path}`, { method: 'POST', headers: h, body: typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data ?? {}) }).then((r) => r.status);
  const answers = async (word, what) => { const n = events.length; await post('/say', { text: `Answer with only the word ${word}.` }); await until(`${what}: ${word}`, () => events.slice(n).some((e) => e.type === 'jarvis' && e.text.toLowerCase().includes(word))); console.log(`PASS ${what}`); };
  await until('ears', () => events.some((e) => e.type === 'ears' || (e.type === 'hello' && e.ears)));
  await answers('apple', 'answers');
  // Nonsense from the outside.
  const bad = await Promise.all([post('/say', 'not json'), post('/say', { text: ' ' }), post('/say', { text: null }), post('/answer', { id: 'x', yes: true }), post('/decoded?id=none', Buffer.alloc(5000)), post('/import', Buffer.from('rubbish')), post('/nothing'), post('/settings', { level: 'x', speak: 'y' }),
    ...['/sound?id=9', '/tohear?id=../../x', '/made?file=../../.key', '/%E0%A4%A', '/note?title=%00', '/hand.task', '/chat?id=../../.key'].map((p) => fetch(`${U}${p}`, { headers: h }).then((r) => { r.body?.cancel(); return r.status; }))]);
  console.log('PASS nonsense answered with', bad.join(' ')); await answers('banana', 'still answers after nonsense');
  // Everything at once: talk, microphone, open pages, stop.
  const noise = Buffer.alloc(3200); for (let i = 0; i < 3200; i++) noise[i] = Math.random() * 255;
  await Promise.all([...Array(12)].map((_, i) => post('/say', { text: i % 3 ? `Tell me a long story about number ${i}.` : 'what time is it' })).concat([...Array(200)].map(() => post('/mic', noise))).concat([...Array(60)].map(() => fetch(`${U}/map`, { headers: h }).then((r) => r.text()))));
  await wait(1500); await post('/stop'); await until('quiet after stop', () => events.findLast((e) => e.type === 'busy')?.busy === false, 15_000);
  await answers('cherry', 'a flood, then stop, then a new question');
  for (let i = 0; i < 5; i++) { await post('/say', { text: 'Count slowly to one hundred.' }); await wait(500); await post('/stop'); }
  await answers('mango', 'cut off five times');
  // Parts of him die.
  const ears = kids(/voice\.cjs/), claude = kids(/stream-json/); assert.ok(ears.length === 2 && claude.length >= 1, `helpers ${ears} claude ${claude}`);
  await wait(Math.max(0, 21_000 - performance.now())); for (const p of ears) process.kill(p, 'SIGKILL');
  await until('new ears and voice', () => kids(/voice\.cjs/).length === 2); await answers('lemon', 'his ears and voice died and came back');
  await post('/say', { text: 'Tell me a long story about the sea.' }); await wait(1200); for (const p of kids(/stream-json/)) process.kill(p, 'SIGKILL');
  await wait(1500); await answers('peach', 'Claude died in the middle of a sentence');
  await post('/say', { text: `${'word '.repeat(1500)} That was only a test. Say the word plum.` }); await until('a very long message', () => events.some((e) => e.type === 'jarvis' && /plum/i.test(e.text))); console.log('PASS a very long message');
  const said = events.filter((e) => e.type === 'line').map((e) => e.text), trouble = said.filter((t) => /did not work|not signed in/i.test(t)); assert.ok(new Set(trouble).size === trouble.length && trouble.length <= 2, JSON.stringify(trouble));
  assert.equal(dead, null); assert.ok(!/uncaught|unhandled/i.test(errors), errors.slice(-600)); console.log('PASS never went off');
}
main().then(() => console.log('ALL PASSED'), (e) => { console.error('FAIL', e.message); console.error(errors.slice(-900)); process.exitCode = 1; }).finally(() => { jarvis.kill(); setTimeout(() => process.exit(), 500); });
