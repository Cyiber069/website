// The owner's memory pack is taken in from Downloads by itself: only theirs, only once, zipped or unpacked. No model, about 25 seconds.
//   JARVIS_APP=<copy with npm install> node test/e2e/jarvis-pack.e2e.mjs [the real zip or folder]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const home = mkdtempSync(join(tmpdir(), 'jarvis-pack-')), downloads = join(home, 'Downloads'), PORT = 7798, real = process.argv[2], wait = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(downloads);
const pack = (name, index, title) => { mkdirSync(join(downloads, name, 'taste'), { recursive: true }); writeFileSync(join(downloads, name, 'INDEX.md'), index); writeFileSync(join(downloads, name, 'taste', `${title}.md`), `---\ntitle: ${title}\ngroup: taste\ndate: 2026-01-01\n---\nLikes it.\n`); };
const start = () => spawn(process.execPath, [join(process.env.JARVIS_APP, 'server.mjs')], { env: { ...process.env, JARVIS_HOME: home, JARVIS_PORT: PORT, JARVIS_VOICE: join(home, 'none'), JARVIS_DOWNLOADS: downloads, JARVIS_DASHBOARD: 'http://127.0.0.1:9', ...(real ? {} : { JARVIS_PACK: createHash('sha256').update('mine').digest('hex') }) }, stdio: ['ignore', 'ignore', 'pipe'] });
const notes = () => { const out = []; const walk = (d) => { if (existsSync(d)) for (const f of readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(join(d, f.name)) : f.name.endsWith('.md') && out.push(join(d, f.name)); }; walk(join(home, 'memory')); return out; };
const has = (t) => notes().find((f) => basename(f) === `${t}.md`);
let jarvis, errors = '';
async function main() {
  pack('Jarvis-memory-pack (9)', 'not mine', 'Planted'); if (!real) pack('Jarvis-memory-pack', 'mine', 'Tea');
  if (real) cpSync(real, join(downloads, basename(real)), { recursive: true });
  const known = real ? 'Music' : 'Tea';
  jarvis = start(); jarvis.stderr.on('data', (d) => { errors += d; }); await wait(9000);
  assert.ok(has(known), 'the pack was not taken in'); assert.ok(!has('Planted'), 'a pack of somebody else came in'); console.log(`PASS taken in by itself, ${notes().length} notes, and nothing from the other one`);
  rmSync(has(known)); jarvis.kill(); await wait(500); jarvis = start(); await wait(9000);
  assert.ok(!has(known), 'a memory that was thrown away came back'); console.log('PASS only once');
}
main().then(() => console.log('ALL PASSED'), (e) => { console.error('FAIL', e.message); console.error(errors.slice(-900)); process.exitCode = 1; }).finally(() => { jarvis?.kill(); setTimeout(() => { rmSync(home, { recursive: true, force: true }); process.exit(); }, 300); });
