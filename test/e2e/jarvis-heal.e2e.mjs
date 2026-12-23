// Jarvis renews himself in the real app: a new version comes in, a damaged file is repaired, and a version that does not start is put back.
// JARVIS_APP=<a folder with his node_modules> ELECTRON=<path to electron> xvfb must be on DISPLAY. No model is used.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FROM = new URL('../../public/jarvis/', import.meta.url).pathname, WORDS = new URL('../../public/js/jarvis-words.js', import.meta.url).pathname;
const home = mkdtempSync(join(tmpdir(), 'jarvis-heal-')), app = join(home, 'app'), port = 7790, sitePort = 7791; mkdirSync(app);
const site = {}; for (const f of readdirSync(FROM)) if (statSync(join(FROM, f)).isFile() && !/^install|^sums/.test(f)) site[f] = readFileSync(join(FROM, f)); site['jarvis-words.js'] = readFileSync(WORDS);
for (const [f, d] of Object.entries(site)) writeFileSync(join(app, f), d);
cpSync(join(FROM, 'sums.txt'), join(app, 'sums.txt')); symlinkSync(join(process.env.JARVIS_APP, 'node_modules'), join(app, 'node_modules'));
const list = () => `${Object.entries(site).map(([f, d]) => `${createHash('sha256').update(d).digest('hex')}  ${f}`).join('\n')}\n`;
const web = http.createServer((q, r) => { const f = q.url.split('/').pop(), d = f === 'sums.txt' ? list() : site[f]; r.writeHead(d ? 200 : 404).end(d ?? ''); }).listen(sitePort, '127.0.0.1');
const env = { ...process.env, JARVIS_HOME: home, JARVIS_PORT: port, JARVIS_DASHBOARD: `http://127.0.0.1:${sitePort}`, JARVIS_CLAUDE: '/bin/false', JARVIS_VOICE: join(home, 'none'), JARVIS_REST: '0', JARVIS_HEAL: '1500' };
const logged = () => { try { return readFileSync(join(home, 'jarvis.log'), 'utf8'); } catch { return ''; } }, has = (f) => readFileSync(join(app, f), 'utf8'), mark = () => { try { return JSON.parse(readFileSync(join(home, 'updated.json'), 'utf8')); } catch { return {}; } };
const until = async (what, ok, s = 60) => { for (let i = 0; i < s * 4; i++) { if (await ok()) return console.log('PASS', what); await new Promise((r) => setTimeout(r, 250)); } console.log(logged().slice(-3000), mark()); throw new Error(`FAIL ${what}`); };
const on = () => fetch(`http://127.0.0.1:${port}/page.js`).then((r) => r.status < 500, () => false);
const starts = () => logged().split('Jarvis is on.').length - 1;
const p = spawn(process.env.ELECTRON, [join(app, 'main.cjs'), '--no-sandbox', `--user-data-dir=${join(home, 'data')}`], { env, stdio: 'ignore', detached: true });
let failed = false;
try {
  await until('starts', on);
  site['server.mjs'] = Buffer.concat([site['server.mjs'], Buffer.from('\nconsole.log("SECOND");\n')]); writeFileSync(join(app, 'page.css'), 'damaged');
  await until('takes the new version and opens again by himself', () => starts() === 2 && logged().includes('SECOND') && on());
  if (has('page.css') !== String(site['page.css'])) throw new Error('FAIL the damaged file is still damaged'); console.log('PASS repairs a damaged file');
  await until('knows that it works', () => mark().ok === true && /The new version works/.test(logged()));
  const good = has('server.mjs'); site['server.mjs'] = Buffer.concat([Buffer.from(good), Buffer.from('\nthrow new Error("THIRD");\n')]);
  await until('puts the old one back when the new one does not start', () => starts() >= 3 && /old one is put back/.test(logged()) && has('server.mjs') === good && on());
  const n = starts(); await new Promise((r) => setTimeout(r, 6000));
  if (starts() !== n || !mark().bad) throw new Error('FAIL takes the bad version again'); console.log('PASS leaves the bad version alone');
  site['server.mjs'] = Buffer.concat([Buffer.from(good), Buffer.from('\nconsole.log("FOURTH");\n')]);
  await until('takes the next good one', () => logged().includes('FOURTH') && on());
  console.log('ALL PASSED');
} catch (e) { console.log(e.message); failed = true; }
// Only what this test started: everything whose command line has its own folder.
for (const d of readdirSync('/proc').filter((x) => /^\d+$/.test(x) && x !== String(process.pid))) try { if (readFileSync(`/proc/${d}/cmdline`, 'utf8').includes(home)) process.kill(Number(d), 'SIGKILL'); } catch { /* gone */ }
web.close(); await new Promise((r) => setTimeout(r, 500)); rmSync(home, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
