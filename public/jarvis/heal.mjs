// Jarvis looks after himself. His own files are compared with the ones on the site: a damaged one is brought back and a newer version
// comes in by itself, checked first, and main.cjs puts the old one back when the new one does not start. What went wrong while he
// worked is written down, and once a day an agent learns from it (the mechanic in server.mjs). He never writes his own program.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const sum = (data) => createHash('sha256').update(data).digest('hex');
const sumOf = (f) => { try { return sum(readFileSync(f)); } catch { return ''; } };
/** The list of his files with their sums, or null when it is anything else: an error page, half a list, a path to somewhere else. */
export function fileList(text) {
  const l = String(text).trim().split('\n').map((x) => /^([0-9a-f]{64}) {2}([\w-][\w.-]*)$/.exec(x));
  return l.length >= 20 && l.every(Boolean) && l.some((x) => x[2] === 'server.mjs') ? l.map(([, want, name]) => ({ want, name })) : null;
}

export function healer({ app, home, from, get = fetch, node = process.execPath }) {
  const MARK = join(home, 'updated.json'), NEXT = join(home, 'next'), LAST = join(home, 'last');
  const fetched = async (path) => { const r = await get(`${from}${path}`, { signal: AbortSignal.timeout(60_000), cache: 'no-store' }); if (!r.ok) throw new Error(`${path} answered ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
  const mark = () => { try { return JSON.parse(readFileSync(MARK, 'utf8')); } catch { return {}; } };
  /** parts: a new version also needs parts that only the install line brings. */
  async function look() {
    const text = (await fetched('/jarvis/sums.txt')).toString(), list = fileList(text); if (!list) throw new Error('That is no list of files.');
    const id = sum(text), need = list.filter((f) => sumOf(join(app, f.name)) !== f.want);
    return { id, text, need, bad: mark().bad === id, parts: need.some((f) => ['package.json', 'get.mjs', 'shell.cjs'].includes(f.name)) };
  }
  /** Brings what is missing and puts it in place. Nothing is touched before every file is whole and reads as a program. */
  async function mend({ id, text, need }) {
    rmSync(NEXT, { recursive: true, force: true }); mkdirSync(NEXT, { recursive: true });
    for (const f of need) { const d = await fetched(`/${f.name === 'jarvis-words.js' ? 'js' : 'jarvis'}/${f.name}`); if (sum(d) !== f.want) throw new Error(`${f.name} did not come in whole.`); writeFileSync(join(NEXT, f.name), d); }
    copyFileSync(join(app, 'package.json'), join(NEXT, 'package.json')); // so node reads .js the way the app does
    for (const f of need) if (/\.[cm]?js$/.test(f.name)) await new Promise((ok, no) => execFile(node, ['--check', join(NEXT, f.name)], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, timeout: 20_000 }, (e) => (e ? no(new Error(`${f.name} does not read as a program.`)) : ok())));
    rmSync(LAST, { recursive: true, force: true }); mkdirSync(LAST, { recursive: true });
    for (const f of [...need.map((x) => x.name), 'sums.txt']) if (existsSync(join(app, f))) copyFileSync(join(app, f), join(LAST, f));
    writeFileSync(MARK, JSON.stringify({ id, ok: false, tries: 0, at: Date.now() }), { mode: 0o600 });
    for (const f of need) renameSync(join(NEXT, f.name), join(app, f.name));
    writeFileSync(join(app, 'sums.txt'), text); rmSync(NEXT, { recursive: true, force: true });
    return need.length;
  }
  return { look, mend };
}

/** What went wrong or took too long, with when and what. Only on this laptop. */
export function flaws(home, now = () => new Date()) {
  const F = join(home, 'flaws.jsonl');
  const all = () => { try { return readFileSync(F, 'utf8').trim().split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); } catch { return []; } };
  return {
    add(kind, text) {
      try {
        if (existsSync(F) && statSync(F).size > 200_000) writeFileSync(F, `${all().slice(-300).map((x) => JSON.stringify(x)).join('\n')}\n`, { mode: 0o600 });
        appendFileSync(F, `${JSON.stringify({ at: now().toISOString(), kind, text: String(text).replace(/\s+/g, ' ').slice(0, 400) })}\n`, { mode: 0o600 });
      } catch (err) { console.error('flaws', err.message); }
    },
    since: (ms) => all().filter((x) => now() - new Date(x.at) < ms),
    file: F,
  };
}
