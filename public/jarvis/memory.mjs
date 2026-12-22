// Jarvis's memory: a folder of plain notes on this laptop (~/Jarvis/memory/<group>/<title>.md). Looking something up is
// done here with no AI, so it is free and has no limit but the disk. The folder also opens in Obsidian as it is.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

export const GROUPS = ['me', 'people', 'money', 'business', 'decisions', 'ideas', 'routine', 'taste', 'chats', 'other'];
const SMALL = new Set('a an and are as at be been but by can could did do does for from get got had has have he her him his how i if in into is it its just like me my now of ok on or our out please she so some tell than that the their them then there they this to up us was we were what when where which who why will with would you your hey jarvis claude about go know make want need'.split(' '));
export const words = (t) => [...new Set((String(t).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).filter((w) => !SMALL.has(w)))];
const SECRETS = /\b(?:sk-[a-z0-9_-]{16,}|shpat_\w+|gh[pousr]_\w{20,}|AKIA\w{12,}|xox[abp]-\S+)|\b(?:\d[ -]?){13,19}\b|\b(?:password|passcode|pin|cvv)\s*(?:is|:|=)\s*\S+/i;
const clean = (t) => String(t).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 90);

export function parseNote(text, file) {
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  const meta = Object.fromEntries((head?.[1] || '').split(/\r?\n/).map((l) => /^(\w+):\s*(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
  const body = head ? text.slice(head[0].length) : text;
  return { title: meta.title || basename(file, '.md'), group: basename(dirname(file)), date: meta.date || '', source: meta.source || '', body: body.trim(), head: head?.[1] ?? '', links: [...body.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()) };
}

export function memory(home) {
  const root = join(home, 'memory');
  for (const g of GROUPS) mkdirSync(join(root, g), { recursive: true });
  const cache = new Map(); // file -> { at, note }: a note edited by hand or by Claude is read again
  function notes() {
    const seen = new Set();
    for (const g of readdirSync(root, { withFileTypes: true })) if (g.isDirectory() && !g.name.startsWith('.')) for (const f of readdirSync(join(root, g.name))) {
      if (!f.endsWith('.md')) continue;
      const file = join(root, g.name, f), at = statSync(file).mtimeMs; seen.add(file);
      if (cache.get(file)?.at !== at) { const note = parseNote(readFileSync(file, 'utf8'), file); cache.set(file, { at, note: { ...note, file, at, low: note.body.toLowerCase(), lowTitle: note.title.toLowerCase() } }); }
    }
    for (const f of cache.keys()) if (!seen.has(f)) cache.delete(f);
    return [...cache.values()].map((c) => c.note);
  }
  const has = (text, w) => new RegExp(`(?<![\\p{L}\\p{N}])${w}`, 'u').test(text);
  /** The notes that fit best. A word few notes have counts for more than one they all have. */
  function search(q, limit = 8) {
    const all = notes(), ws = words(q);
    if (!ws.length) return all.sort((a, b) => b.at - a.at).slice(0, limit).map((n) => ({ ...n, score: 0 }));
    const rare = ws.map((w) => { const n = all.filter((x) => has(x.lowTitle, w) || has(x.low, w)).length; return n ? Math.log(1 + all.length / n) : 0; });
    return all.map((n) => ({ ...n, score: ws.reduce((s, w, i) => s + (rare[i] && has(n.lowTitle, w) ? rare[i] * 3 : 0) + (rare[i] && has(n.low, w) ? rare[i] : 0), 0) }))
      .filter((n) => n.score > 0).sort((a, b) => b.score - a.score || b.at - a.at).slice(0, limit);
  }
  /** The lines of a note that carry the words, for a short reminder. */
  function lines(note, q, max = 420) {
    const ws = words(q), ls = note.body.split('\n').filter((l) => l.trim());
    const best = ls.map((l, i) => ({ l, i, s: ws.filter((w) => l.toLowerCase().includes(w)).length })).sort((a, b) => b.s - a.s || a.i - b.i);
    let out = '';
    for (const { l } of best) { if (out.length + l.length > max && out) break; out += `${out ? ' ' : ''}${l.trim().slice(0, max)}`; }
    return out;
  }
  const find = (title) => { const t = clean(title).toLowerCase(); return notes().find((n) => clean(n.title).toLowerCase() === t) ?? null; };
  const today = () => new Date().toLocaleDateString('en-CA');
  return {
    root, notes, search, lines, find,
    /** What comes to mind by itself with the owner's words: at most three notes, only when they really fit. */
    recall: (q) => { const hits = search(q, 3); return hits.filter((n) => n.score >= 4 && n.score >= hits[0].score * 0.5).map((n) => ({ title: n.title, group: n.group, text: lines(n, q) })); },
    /** One new fact: added to the note with that title, or a new note. */
    remember({ title, group, text, source }) {
      const t = clean(title), body = String(text).trim();
      if (!t || !body) throw new Error('A memory needs a title and a text.');
      if (SECRETS.test(body)) throw new Error('That looks like a password, key or card number. Those are never saved in memory.');
      const there = find(t);
      if (there) {
        if (there.low.includes(body.toLowerCase())) return there;
        const raw = readFileSync(there.file, 'utf8').replace(/^(---\r?\n[\s\S]*?\bdate:).*$/m, `$1 ${today()}`);
        writeFileSync(there.file, `${raw.trimEnd()}\n${today()}: ${body}\n`, { mode: 0o600 });
        return find(t);
      }
      const g = GROUPS.includes(group) ? group : 'other';
      writeFileSync(join(root, g, `${t}.md`), `---\ntitle: ${t}\ngroup: ${g}\ndate: ${today()}\nsource: ${clean(source || 'said to Jarvis')}\n---\n${body}\n`, { mode: 0o600 });
      return find(t);
    },
    forget(title) { const n = find(title); if (!n) throw new Error('There is no memory with that name.'); rmSync(n.file); return n.title; },
    /** Take in a memory pack: a folder of <group>/<title>.md. A note that is already there is kept as it is. */
    take(from) {
      let n = 0;
      const walk = (dir) => { for (const f of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, f.name);
        if (f.isDirectory()) { if (!f.name.startsWith('.') && f.name !== '__MACOSX') walk(p); continue; }
        const g = basename(dir);
        if (!f.name.endsWith('.md') || !GROUPS.includes(g)) continue;
        const note = parseNote(readFileSync(p, 'utf8'), p), to = join(root, g, `${clean(note.title)}.md`);
        if (!existsSync(to)) { writeFileSync(to, readFileSync(p, 'utf8'), { mode: 0o600 }); n += 1; }
      } };
      walk(from);
      return n;
    },
    /** Every memory as a star, and which ones belong together. chats: past chats that have no note yet. */
    graph(chats = []) {
      const all = notes(), titles = new Map(all.map((n, i) => [n.title.toLowerCase(), i]));
      const stars = all.map((n) => ({ title: n.title, group: n.group, date: n.date, size: Math.min(1, n.body.length / 1500) }));
      const links = [];
      all.forEach((n, i) => { for (const l of new Set(n.links)) { const j = titles.get(l.toLowerCase()); if (j !== undefined && j !== i) links.push([i, j]); } });
      for (const c of chats) if (!titles.has(c.title.toLowerCase())) { titles.set(c.title.toLowerCase(), stars.length); stars.push({ title: c.title, group: 'chats', date: c.date, size: 0.3, chat: c.id }); }
      return { stars, links };
    },
  };
}

/** Open a zip into a folder that is gone again after `use`. The tar on Mac and Windows opens zips. */
export function unzipped(file, use) {
  const tmp = mkdtempSync(join(tmpdir(), 'jarvis-'));
  try { execFileSync('tar', ['-xf', file, '-C', tmp]); return use(tmp); } finally { rmSync(tmp, { recursive: true, force: true }); }
}
