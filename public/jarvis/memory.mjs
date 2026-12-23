// Jarvis's memory: a folder of plain notes on this laptop (~/Jarvis/memory/<group>/<title>.md). Looking something up is
// done here with no AI, so it is free and has no limit but the disk. The folder also opens in Obsidian as it is.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { factLine, live, load, retire, save, SOURCES, told } from './mind.mjs';

export const GROUPS = ['me', 'people', 'money', 'business', 'decisions', 'ideas', 'routine', 'taste', 'chats', 'other'];
const SMALL = new Set('a an and are as at be been but by can could did do does for from get got had has have he her him his how i if in into is it its just like me my now of ok on or our out please she so some tell than that the their them then there they this to up us was we were what when where which who why will with would you your hey jarvis claude about go know make want need'.split(' '));
export const words = (t) => [...new Set((String(t).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).filter((w) => !SMALL.has(w)))];
const SECRETS = /\b(?:sk-[a-z0-9_-]{16,}|shpat_\w+|gh[pousr]_\w{20,}|AKIA\w{12,}|xox[abp]-\S+)|\b(?:password|passcode)\s*(?:is|:|=)\s*\S+|\b(?:pin|cvv)\s*(?:is|:|=)\s*\d{3,}/i;
/** A number in the form of a card, that also passes the sum every card has. A phone number or an order id is neither. */
const card = (t) => [...String(t).matchAll(/\b(?:[2-6]\d{3}(?:[ -]?\d{4}){3}|3[47]\d\d[ -]?\d{6}[ -]?\d{5})\b/g)].some(([m]) => [...m.replace(/\D/g, '')].reverse().reduce((s, d, i) => s + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : +d), 0) % 10 === 0);
const clean = (t) => String(t).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 90);

export function parseNote(text, file) {
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  const meta = Object.fromEntries((head?.[1] || '').split(/\r?\n/).map((l) => /^(\w+):\s*(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2].trim()]));
  const body = head ? text.slice(head[0].length) : text;
  return { title: meta.title || basename(file, '.md'), group: basename(dirname(file)), date: meta.date || '', source: meta.source || '', body: body.trim(), head: head?.[1] ?? '', links: [...body.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()) };
}

/** The owner's family is not Jarvis's business, unless they switch that off themselves. A customer's family member is something else, so the words must point at the owner. */
const KIN = '(?:mom|mum|mummy|mommy|mam|mama|mother|dad|daddy|father|sister|brother|siblings?|parents?|grandma|grandmother|granny|grandpa|grandfather|aunt|auntie|uncle|cousin|wife|husband|girlfriend|boyfriend|son|daughter|kids?|children)';
const family = (name) => { const me = `(?:my|our|your|(?:owner|user${name ? `|${name.replace(/\W/g, '')}` : ''})['’]?s?)`; return new RegExp(`(?<!\\w)${me}\\s+(?:\\w+\\s+)?${KIN}\\b(?!['’]?s?\\s+(?:day|compan(?:y|ies)|bikes?|e-?bikes?|range|sizes?|helmets?|section))|\\b${KIN}\\s+(?:of|to)\\s+(?:the\\s+)?${me}\\b`, 'i'); };
const HOME_LIFE = /\b(?:home address|date of birth|passport|national insurance|id number|medical|diagnos\w+)\b/i;

export function memory(home, owner = () => '') {
  const root = join(home, 'memory'), BOOKS = join(dirname(fileURLToPath(import.meta.url)), 'knowledge.txt'), NEVER = join(home, 'never.json');
  /** Names and words the owner does not want in here, kept only on this laptop. */
  const never = () => load(NEVER, []);
  const kin = (t) => family(owner()).test(t), barred = (t) => kin(t) || HOME_LIFE.test(t) || never().some((w) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(t));
  /** Out of sight and out of every search. In .removed for when it was a mistake, gone for good after a month. */
  const away = (file, body) => { const d = join(root, '.removed'); mkdirSync(d, { recursive: true }); writeFileSync(join(d, `${Date.now()} ${basename(file)}`), body, { mode: 0o600 }); };
  try { for (const f of readdirSync(join(root, '.removed'))) if (Date.now() - parseInt(f, 10) > 30 * 864e5) rmSync(join(root, '.removed', f)); } catch { /* nothing was removed yet */ }
  for (const g of GROUPS) mkdirSync(join(root, g), { recursive: true });
  /** What he comes with: general knowledge, one file with many notes. Read only, never mixed up with what he knows about the owner. */
  const books = existsSync(BOOKS) ? readFileSync(BOOKS, 'utf8').split(/\n?^\f\n/m).filter((t) => t.trim()).map((t) => { const n = parseNote(t, 'knowledge/x.md'); return { ...n, group: 'knowledge', low: n.body.toLowerCase(), lowTitle: n.title.toLowerCase(), at: 0, book: true }; }) : [];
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
  function search(q, limit = 8, all = notes()) {
    const ws = words(q);
    if (!ws.length) return all.sort((a, b) => b.at - a.at).slice(0, limit).map((n) => ({ ...n, score: 0 }));
    const rare = ws.map((w) => { const n = all.filter((x) => has(x.lowTitle, w) || has(x.low, w)).length; return n ? Math.log(1 + all.length / n) : 0; });
    return all.map((n) => ({ ...n, score: ws.reduce((s, w, i) => s + (rare[i] && has(n.lowTitle, w) ? rare[i] * 3 : 0) + (rare[i] && has(n.low, w) ? rare[i] : 0), 0) }))
      .filter((n) => n.score > 0).sort((a, b) => b.score - a.score || b.at - a.at).slice(0, limit);
  }
  /** The lines of a note that carry the words, for a short reminder. */
  function lines(note, q, max = 420) {
    const ws = words(q), ls = live(note).map(told);
    const best = ls.map((l, i) => ({ l, i, s: ws.filter((w) => l.toLowerCase().includes(w)).length })).sort((a, b) => b.s - a.s || a.i - b.i);
    let out = '';
    for (const { l } of best) { if (out.length + l.length > max && out) break; out += `${out ? ' ' : ''}${l.trim().slice(0, max)}`; }
    return out;
  }
  const find = (title) => { const t = clean(title).toLowerCase(); return notes().find((n) => clean(n.title).toLowerCase() === t) ?? null; };
  const today = () => new Date().toLocaleDateString('en-CA');
  return {
    root, notes, search, lines, barred, never, find: (title) => find(title) ?? books.find((b) => b.lowTitle === String(title).trim().toLowerCase()) ?? null,
    library: (q, limit = 4) => search(q, limit, books).map((n) => ({ title: n.title, date: n.date, text: n.body.slice(0, 3500) })),
    /** The owner wants somebody or something out for good: the notes about it go, the lines in other notes go, and it is never saved again. */
    bar(name) {
      const w = String(name).trim(); if (w.length < 2) throw new Error('Which name or word?');
      if (!never().some((x) => x.toLowerCase() === w.toLowerCase())) save(NEVER, JSON.stringify([...never(), w]));
      return this.sweep();
    },
    /** Takes what may not be in here out of every note. Returns how many notes changed. */
    sweep() {
      let n = 0;
      for (const x of notes()) {
        const raw = readFileSync(x.file, 'utf8');
        if (barred(x.title)) { away(x.file, raw); rmSync(x.file); n += 1; continue; }
        if (!barred(x.body)) continue;
        const keep = x.body.split('\n').filter((l) => !barred(l)), text = keep.filter((l) => l.trim() && !/^related:/i.test(l)).join('');
        away(x.file, raw); n += 1;
        // Somebody whose note begins with being family: the whole person goes, and the name out of all other notes too.
        if (x.group === 'people' && kin(x.body.split(/(?<=[.!?])\s|\n/).slice(0, 2).join(' '))) { rmSync(x.file); if (x.title.split(' ').length < 4 && !never().includes(x.title)) return n + this.bar(x.title); } else if (!text) rmSync(x.file); else save(x.file, `${raw.slice(0, raw.length - raw.trimStart().length)}${x.head ? `---\n${x.head}\n---\n` : ''}${keep.join('\n')}\n`);
      }
      return n;
    },
    /** What comes to mind by itself with the owner's words: at most three notes, only when they really fit. */
    recall: (q) => { const hits = search(q, 3); return hits.filter((n) => n.score >= 4 && n.score >= hits[0].score * 0.5).map((n) => ({ title: n.title, group: n.group, text: lines(n, q) })); },
    /** One new fact: added to the note with that title, or a new note. */
    remember({ title, group, text, source, from, wrong = '' }) {
      const t = clean(title), body = String(text).trim();
      if (!t || !body) throw new Error('A memory needs a title and a text.');
      if (SECRETS.test(body) || card(body)) throw new Error('That looks like a password, key or card number. Those are never saved in memory.');
      if (barred(`${t} ${body}`)) throw new Error('The owner does not want family or private life in memory. Not saved, and do not bring it up.');
      // The same wrong number in another note about the business goes too, when it is named clearly enough.
      const others = (mine) => { if (words(wrong).length < 2 || !/\d/.test(wrong)) return 0; let n = 0; for (const x of notes()) { if (x.title === mine || !['money', 'business', 'decisions'].includes(x.group)) continue; const r = retire(x.body, wrong); if (r.n) { save(x.file, readFileSync(x.file, 'utf8').replace(x.body, () => r.body)); n += r.n; } } return n; };
      const there = find(t), line = body.includes('\n') ? body : factLine(body, from);
      if (there) {
        const same = (f) => f.text.toLowerCase() === body.toLowerCase(), known = body.includes('\n') ? there.body.includes(body) : live(there).some(same); if (known && !wrong) return there;
        const retired = wrong ? retire(there.body, wrong, body) : { n: 0 }, gone = retired.n;
        const raw = readFileSync(there.file, 'utf8').replace(/^(---\r?\n[\s\S]*?\bdate:).*$/m, `$1 ${today()}`);
        save(there.file, `${(wrong ? raw.replace(there.body, () => retired.body) : raw).trimEnd()}\n${known ? '' : `${line}\n`}`);
        return { ...find(t), retired: gone + others(t) };
      }
      const g = GROUPS.includes(group) ? group : 'other';
      writeFileSync(join(root, g, `${t}.md`), `---\ntitle: ${t}\ngroup: ${g}\ndate: ${today()}\nsource: ${clean(source || SOURCES[from] || 'not known')}\n---\n${line}\n`, { mode: 0o600 });
      return { ...find(t), retired: others(t) };
    },
    forget(title) { const n = find(title); if (!n) throw new Error('There is no memory with that name.'); away(n.file, readFileSync(n.file, 'utf8')); rmSync(n.file); return n.title; },
    /** Take in a memory pack: a folder of <group>/<title>.md. A note that is already there is kept as it is, unless the pack says `replace: yes` (a mistake put right) or `remove: yes`. */
    take(from) {
      let n = 0;
      const walk = (dir) => { for (const f of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, f.name);
        if (f.isDirectory()) { if (!f.name.startsWith('.') && f.name !== '__MACOSX') walk(p); continue; }
        const g = basename(dir);
        if (!f.name.endsWith('.md') || !GROUPS.includes(g)) continue;
        const note = parseNote(readFileSync(p, 'utf8'), p), to = join(root, g, `${clean(note.title)}.md`);
        if (/^remove:\s*yes/m.test(note.head)) { if (existsSync(to)) { away(to, readFileSync(to, 'utf8')); rmSync(to); n += 1; } continue; }
        if (barred(`${note.title} ${note.body}`)) continue;
        if (!existsSync(to) || (/^replace:\s*yes/m.test(note.head) && readFileSync(to, 'utf8') !== readFileSync(p, 'utf8'))) { writeFileSync(to, readFileSync(p, 'utf8'), { mode: 0o600 }); n += 1; }
      } };
      walk(from);
      return n;
    },
    /** Every memory as a star, and which ones belong together. chats: past chats that have no note yet. */
    graph(chats = []) {
      const all = [...notes(), ...books], titles = new Map(all.map((n, i) => [n.title.toLowerCase(), i]));
      const stars = all.map((n) => ({ title: n.title, group: n.group, date: n.date, size: Math.min(1, n.body.length / 1500), ...(n.group === 'chats' && { part: section(n.title, n.body) }) }));
      const links = [];
      all.forEach((n, i) => { for (const l of new Set(n.links)) { const j = titles.get(l.toLowerCase()); if (j !== undefined && j !== i) links.push([i, j]); } });
      for (const c of chats) if (!titles.has(c.title.toLowerCase()) && !barred(c.title)) { titles.set(c.title.toLowerCase(), stars.length); stars.push({ title: c.title, group: 'chats', date: c.date, size: 0.3, chat: c.id, part: section(c.title, c.first ?? '') }); }
      return { stars, links };
    },
  };
}

/** Which section of the chat list a chat belongs in, by its words. The name counts more than the text. */
const PARTS = { 'Business and customers': /customers?|orders?|refund|support|supplier|payments?|payouts?|invoice|ebikes?|agent|whatsapp|inbox/g, 'Shops and websites': /shopify|stores?|websites?|landing|pages?|product|theme|checkout|site/g, 'Ads and marketing': /ads?|adverts?|advertising|marketing|campaigns?|hooks?|creatives?|copy|outreach|strategy|agency|council/g, 'Videos and social': /videos?|youtube|tiktok|instagram|facebook|shorts?|reels?|episodes?|capcut|captions?|clips?|roblox|faceless|post(?:ing)?/g, 'Learning and research': /study|student|research|essay|explain|learn|course|maths?|homework|exam/g, 'Apps and tools': /apps?|code|python|github|repos?|skills?|plugin|extension|install|laptop|screen|jarvis|claude|setup/g };
export function section(title, text = '') {
  const n = (re, t) => (` ${t.toLowerCase()} `.match(new RegExp(`(?<![a-z])(?:${re.source})(?![a-z])`, 'g')) ?? []).length;
  const best = Object.entries(PARTS).map(([k, re]) => [k, n(re, title) * 6 + Math.min(6, n(re, text.slice(0, 1500)))]).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : 'Other';
}

/** Open a zip into a folder that is gone again after `use`. The tar on Mac and Windows opens zips. */
export function unzipped(file, use) {
  const tmp = mkdtempSync(join(tmpdir(), 'jarvis-'));
  try { execFileSync('tar', ['-xf', file, '-C', tmp]); return use(tmp); } finally { rmSync(tmp, { recursive: true, force: true }); }
}
