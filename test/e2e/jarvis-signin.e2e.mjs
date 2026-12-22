// A laptop where Claude is not signed in: said once, a button signs in, and Jarvis goes on. REAL Claude model.
//   JARVIS_APP=<copy of public/jarvis with npm install done> node test/e2e/jarvis-signin.e2e.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = mkdtempSync(join(tmpdir(), 'jarvis-e2e-')), PORT = 7796, local = `http://127.0.0.1:${PORT}`, events = [];
const real = execFileSync('which', ['claude'], { encoding: 'utf8' }).trim(), fake = join(home, 'claude');
// The real program with a bad sign in until "auth login" was run.
writeFileSync(fake, `#!/bin/bash
if [ "$1 $2" = "auth login" ]; then sleep 1; touch "${home}/in"; exit 0; fi
if [ ! -f "${home}/in" ]; then
  if [ "$1 $2" = "auth status" ]; then echo '{"loggedIn": false}'; exit 1; fi
  unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR; export CLAUDE_CODE_OAUTH_TOKEN=bad CLAUDE_CONFIG_DIR="${home}/none"
fi
exec "${real}" "$@"
`); chmodSync(fake, 0o755);
const jarvis = spawn(process.execPath, [join(process.env.JARVIS_APP, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_VOICE: '/none', JARVIS_DASHBOARD: 'http://127.0.0.1:9', JARVIS_CLAUDE: fake }, stdio: 'inherit' });
const until = async (what, find, ms = 40_000) => { const end = Date.now() + ms; for (;;) { const hit = find(); if (hit) return hit; if (Date.now() > end) throw new Error(`Never happened: ${what}. ${JSON.stringify(events.slice(-6)).slice(0, 900)}`); await new Promise((r) => setTimeout(r, 100)); } };
try {
  for (let i = 0; i < 50 && !(await fetch(local).then((r) => r.ok).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 200));
  const key = readFileSync(join(home, '.key'), 'utf8');
  fetch(`${local}/events?k=${key}`).then(async (r) => { let buf = ''; for await (const c of r.body) { buf += Buffer.from(c).toString(); const all = buf.split('\n\n'); buf = all.pop(); for (const e of all) events.push(JSON.parse(e.slice(6))); } }).catch(() => {});
  const post = async (path, data) => (await fetch(`${local}${path}`, { method: 'POST', headers: { 'x-jarvis': key }, body: JSON.stringify(data ?? {}) })).status;
  const problems = () => events.filter((e) => e.type === 'problem'), aloud = () => events.filter((e) => e.type === 'line').map((e) => e.text).join(' ');
  await until('the page is told', () => events.some((e) => e.type === 'hello')); await new Promise((r) => setTimeout(r, 1500));
  for (let i = 1; i <= 3; i++) { await post('/say', { text: 'how are you doing today' }); await until('a problem on the screen', () => problems().length >= i); await until('quiet', () => events.findLast((e) => e.type === 'busy')?.busy === false); }
  assert.ok(problems().every((p) => /Press Sign in to Claude/.test(p.text)), JSON.stringify(problems()));
  assert.equal(aloud().match(/not signed in/g).length, 1, 'said out loud only once'); console.log('PASS said once');
  assert.ok(events.some((e) => e.type === 'claude' && e.on === false) || events.find((e) => e.type === 'hello').claudeOn === false);
  assert.equal(await post('/claude'), 200); await until('the page knows', () => events.findLast((e) => e.type === 'claude')?.on); console.log('PASS signed in from the button');
  const n = events.length; await post('/say', { text: 'Say the word banana.' });
  await until('an answer', () => events.slice(n).some((e) => e.type === 'jarvis' && /banana/i.test(e.text))); console.log('PASS answers after it\nALL PASSED');
} catch (err) { console.error('FAIL', err.message); process.exitCode = 1; } finally { jarvis.kill(); setTimeout(() => { rmSync(home, { recursive: true, force: true }); process.exit(); }, 800); }
