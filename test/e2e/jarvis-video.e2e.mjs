// "Make me a video": Jarvis has to make it at once, with no question, and it has to come up in his window. Uses the REAL
// Claude model once (a few cents) and the real shop for one picture and price, so it is not in npm run test:e2e:
//   JARVIS_APP=<copy of public/jarvis with npm install and jarvis-words.js> JARVIS_VOICE=<voice files> JARVIS_NODE=<folder of Node> node test/e2e/jarvis-video.e2e.mjs [what to say]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const home = mkdtempSync(join(tmpdir(), 'jarvis-video-')), PORT = 7796, base = `http://127.0.0.1:${PORT}`, at = Date.now(), events = [];
symlinkSync(process.env.JARVIS_NODE, join(home, 'node')); if (process.env.JARVIS_STUDIO) symlinkSync(process.env.JARVIS_STUDIO, join(home, 'studio'));
const jarvis = spawn(process.execPath, [join(process.env.JARVIS_APP, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_DASHBOARD: 'http://127.0.0.1:9', JARVIS_DOWNLOADS: join(home, 'none') }, stdio: ['ignore', 'inherit', 'inherit'] });
const log = (m) => console.log(`[${((Date.now() - at) / 1000).toFixed(1)}s] ${m}`), until = async (what, f, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { const r = f(); if (r) return r; await new Promise((ok) => setTimeout(ok, 200)); } throw new Error(`Waited too long for: ${what}`); };
let browser;
try {
  await until('the app', () => existsSync(join(home, '.key')), 20_000); await new Promise((ok) => setTimeout(ok, 2500));
  const key = readFileSync(join(home, '.key'), 'utf8').trim(), page = await (browser = await chromium.launch()).newPage({ viewport: { width: 1280, height: 860 } });
  (async () => { let left = ''; for await (const c of (await fetch(`${base}/events?k=${key}`)).body) { left += Buffer.from(c).toString(); for (let i; (i = left.indexOf('\n\n')) >= 0; left = left.slice(i + 2)) events.push(JSON.parse(left.slice(6, i))); } })().catch(() => {});
  await page.goto(`${base}/#${key}`).catch(() => {}); await page.waitForTimeout(2500);
  const say = process.argv[2] ?? 'Hey Jarvis, make me a TikTok advert for the 3000 bundle.';
  await fetch(`${base}/say`, { method: 'POST', headers: { 'x-jarvis': key, 'content-type': 'application/json' }, body: JSON.stringify({ text: say }) }); log(`said: ${say}`);
  const a = await until('the video to start', () => events.findLast((e) => e.type === 'agents')?.agents.find((x) => x.name.startsWith('video')), 90_000); log(`started: ${a.task}`);
  const v = await until('the video', () => { const f = events.findLast((e) => e.type === 'agents').agents.find((x) => x.status === 'failed'); if (f) throw new Error(f.result); return events.find((e) => e.type === 'video'); }, 420_000); log(`ready: ${v.file}`);
  assert.ok(!events.some((e) => e.type === 'ask'), 'he asked for a yes'); const spoken = events.filter((e) => e.type === 'jarvis').map((e) => e.text); log(`he said: ${JSON.stringify(spoken)}`); assert.ok(!spoken.join(' ').includes('?'), 'he asked something');
  const file = join(home, 'work', v.file); assert.ok(existsSync(file)); console.log(readFileSync(file.replace(/mp4$/, 'json'), 'utf8'));
  const made = `${base}/made?file=${encodeURIComponent(v.file)}`; assert.equal((await fetch(made)).status, 403);
  const part = await fetch(`${made}&k=${key}`, { headers: { range: 'bytes=100-199' } }); assert.equal(part.status, 206); assert.deepEqual(Buffer.from(await part.arrayBuffer()), readFileSync(file).subarray(100, 200));
  assert.equal((await fetch(`${base}/made?file=${encodeURIComponent('../.key')}&k=${key}`)).status, 404);
  await page.waitForTimeout(1500); assert.ok(await page.locator('#panel video').isVisible(), 'it is not in the window');
  if (process.env.OUT) { await page.screenshot({ path: `${process.env.OUT}.png` }); copyFileSync(file, `${process.env.OUT}.mp4`); }
  log('ALL PASSED');
} catch (e) { console.error(e, JSON.stringify(events.filter((x) => !['map', 'hello', 'voice', 'line'].includes(x.type)).slice(-12)).slice(0, 3000)); process.exitCode = 1; } finally { await browser?.close(); jarvis.kill(); setTimeout(() => process.exit(), 1500); }
