// Closing the window of the real app ends every one of its programs. JARVIS_APP and ELECTRON as in jarvis-heal.e2e.mjs, DISPLAY needed.
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const FROM = new URL('../../public/jarvis/', import.meta.url).pathname;
const home = mkdtempSync(join(tmpdir(), 'jarvis-close-')), app = join(home, 'app'), port = 7792, cdp = 7793;
cpSync(FROM, app, { recursive: true }); cpSync(new URL('../../public/js/jarvis-words.js', import.meta.url).pathname, join(app, 'jarvis-words.js')); symlinkSync(join(process.env.JARVIS_APP, 'node_modules'), join(app, 'node_modules'));
const env = { ...process.env, JARVIS_HOME: home, JARVIS_PORT: port, JARVIS_DASHBOARD: 'http://127.0.0.1:9', JARVIS_CLAUDE: '/bin/false', JARVIS_VOICE: join(home, 'none') };
spawn(process.env.ELECTRON, [join(app, 'main.cjs'), '--no-sandbox', `--remote-debugging-port=${cdp}`, `--user-data-dir=${join(home, 'data')}`], { env, stdio: 'ignore', detached: true });
const running = () => readdirSync('/proc').filter((d) => { try { return /^\d+$/.test(d) && d !== String(process.pid) && readFileSync(`/proc/${d}/cmdline`, 'utf8').includes(home); } catch { return false; } });
const until = async (what, ok) => { for (let i = 0; i < 120; i++) { if (await ok()) return console.log('PASS', what); await new Promise((r) => setTimeout(r, 250)); } throw new Error(`FAIL ${what}`); };
let failed = false;
try {
  let page;
  await until('opens', async () => { try { const b = await chromium.connectOverCDP(`http://127.0.0.1:${cdp}`); page = b.contexts()[0].pages().find((p) => /#/.test(p.url()) && !/mini|glow/.test(p.url())); return page; } catch { return false; } });
  if (!running().length) throw new Error('FAIL sees his programs');
  await page.evaluate(() => { window.close(); }).catch(() => {});
  await until('every program is gone after the window is closed', () => !running().length);
} catch (e) { console.log(e.message, readFileSync(join(home, 'jarvis.log'), 'utf8').slice(-1500)); failed = true; }
for (const d of running()) process.kill(Number(d), 'SIGKILL');
await new Promise((r) => setTimeout(r, 300)); rmSync(home, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
