// Jarvis's fast eyes and hands: he reads the buttons, fields and words of an app as short text and works them by number, no picture
// needed. agent-desktop (Vercel, Apache-2.0) does the reading and pressing, as a child of the Jarvis app, so with Jarvis's own permission.
import { execFile } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const EXE = process.env.JARVIS_HANDS;
/** Only where the reader is there: on a Mac, inside the Jarvis app. */
export const canRead = Boolean(EXE);
/** What is in these is never read. */
const PRIVATE = /password|keychain|1password|bitwarden|lastpass|dashlane|(?<!\bpower ?)bank(?!\s*(?:account|transfer|holiday|details|statement)\b)|barclays|hsbc|lloyds|natwest|santander|halifax|monzo|revolut|starling|authenticator/i;
// It answers a failure with an exit code and the reason as JSON on stdout, so the reason goes first.
/** It keeps what it read in files. Those stay in Jarvis's own folder and are gone at the next start. */
const KEPT = join(process.env.JARVIS_HOME ?? join(homedir(), 'Jarvis'), '.hands');
if (EXE) { rmSync(KEPT, { recursive: true, force: true }); mkdirSync(KEPT, { recursive: true, mode: 0o700 }); }
const ask = (args, signal) => new Promise((ok, no) => execFile(EXE, args, { timeout: 40_000, maxBuffer: 2e7, signal, env: { ...process.env, AGENT_DESKTOP_HOME: KEPT } }, (err, out) => { try { ok(JSON.parse(out)); } catch { no(err ?? new Error('No answer from the screen reader.')); } }));

/** What the owner must say yes to, by the real name of the button and not by what the model says it is. */
export const LAST = /\b(?:send|reply all|post(?!\s+office)|publish|buy|pay|capture payment|check ?out|purchase(?!\s+orders?\b)|subscribe|transfer|confirm|submit|accept|approve|launch|create shipping label|delete|erase|remove|discard|move to (?:trash|bin)|empty (?:bin|trash)|refund|(?:mark as )?fulfil+(?:ed)?|deactivate|block|unfollow|cancel (?:order|subscription)|sign out|log out|uninstall|factory reset|go live|leave without saving)\b|\b(?:place|complete)\b.*\border\b|^order(?: now)?$/i;
/** Enter sends in a chat and on a web form. In these it only sums, saves a cell or starts a new line. */
const CALM = /^(?:gnome-)?(?:calculator|finder|notes|textedit|numbers|pages|keynote|microsoft (?:excel|word|powerpoint)|reminders|calendar|preview|gnome-text-editor)$/i;
/** Web pages only believe a real keyboard, so there the text is typed for real. */
const WEB = /safari|chrome|chromium|firefox|edge|brave|opera|\barc\b|vivaldi|electron|slack|discord|whatsapp/i;
/** What to ask the owner before these steps, or ''. An address bar is free: there enter only opens a page. */
export function lastStep(steps, names, app) {
  const calm = CALM.test(app); let bar = false, before = '';
  for (const s of steps) {
    const key = s.do === 'key' ? String(s.text).toLowerCase().replace(/\s/g, '') : '', full = names.get(s.n) ?? '', name = full.replace(/^\S+ ?/, ''), field = /^(?:text|search|combo)/.test(full);
    if (/^(?:cmd|command|ctrl|control)\+(?:l|t|space)$/.test(key)) bar = true;
    else if (/^address$|address (?:and search )?bar|search bar|smart search|search or enter/i.test(name) && field) bar = true;
    else if (['click', 'double', 'select'].includes(s.do)) { bar = false; if (LAST.test(name)) return name; if (!name && !calm && /^(?:button|link|menuitem|image)/.test(full)) return 'a button without a name'; }
    const enter = /(?:^|\+)(?:enter|return)$/.test(key) || (/^(?:type|fill)$/.test(s.do) && /[\r\n]/.test(s.text ?? ''));
    if (!calm && ((enter && !bar) || /^(?:cmd|ctrl)\+(?:delete|backspace)$|^cmd\+shift\+d$/.test(key) || (key === 'space' && /tab$/.test(before)))) return enter ? 'enter' : key;
    if (enter) bar = false; before = key;
  }
  return '';
}

/** The tree as lines: a number for all that can be used, plain text for the rest. */
export function outline(d, max = 220) {
  const lines = [], names = new Map(), vals = new Map(); let left = 0, focus;
  const walk = (n, deep, over = '') => {
    const what = [n.name, n.description].find((s) => s?.trim())?.trim().replace(/\s+/g, ' ').slice(0, 90) ?? '', val = typeof n.value === 'string' && n.value !== n.name ? n.value.replace(/\s+/g, ' ').slice(0, 120) : '';
    const id = n.ref_id?.split(':e')[1], st = (n.states ?? []).filter((s) => /focused|checked|selected|disabled|expanded/.test(s));
    if (id) { names.set(Number(id), `${n.role} ${what}`.trim()); if (typeof n.value === 'string') vals.set(Number(id), n.value); } if (id && st.includes('focused')) focus = Number(id);
    if (what && !id && what === over) { /* the label of the button it sits in */ }
    else if (id && (what || val || !/scrollarea|group|listbox/.test(n.role)) || (!id && (what || val) && !/window|group/.test(n.role))) {
      if (lines.length < max) lines.push(`${' '.repeat(Math.min(deep, 4))}${id ? `${id} ` : ''}${n.role === 'statictext' ? '' : `${n.role} `}${what}${val ? ` = "${val}"` : ''}${st.length ? ` (${st.join(' ')})` : ''}`); else left += 1;
    }
    for (const c of n.children ?? []) walk(c, deep + (what ? 1 : 0), what || over);
  };
  walk(d.tree, 0);
  return { id: d.snapshot_id, app: d.app, names, vals, focus, text: `${d.app}${d.window?.title ? `, window "${d.window.title}"` : ''}\n${lines.join('\n')}${left ? `\n(${left} more, scroll or give find)` : ''}${d.complete === false ? '\n(part of it, it was still loading)' : ''}` };
}

const failed = (e) => Object.assign(new Error(`${e?.message ?? 'It did not work'}${e?.code ? ` (${e.code})` : ''}`), { code: e?.code });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), squash = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

/** One pair of hands for each worker. touch: the real mouse and keyboard. front: puts an app before all others. */
export function hands({ touch, front } = {}) {
let now = null, count = 0; const seen = new Map(); // the last few readings: a number only means something together with its reading
async function read(app, signal, max) {
  if (!EXE || !app) throw new Error('There is no app to read. Use look_at_screen.');
  if (PRIVATE.test(app)) throw new Error('That app is private and is never read.');
  const r = await ask(['snapshot', '--compact', '--max-depth', '40', '--app', app], signal);
  if (!r.ok) throw failed(r.error);
  if (PRIVATE.test(r.data.window?.title ?? '')) throw new Error('That page is private and is never read.');
  now = outline(r.data, max); now.nr = ++count; now.text = `Reading ${now.nr}. ${now.text}`; seen.set(now.nr, now); seen.delete(now.nr - 8);
  return now;
}

/** Does a few steps in one go and gives back how the app looks after it. may(name) asks the owner before a last step. */
async function act(steps, { reading, final, may, signal } = {}) {
  const was = seen.get(reading); if (!was) throw new Error('That reading is gone. Read the app again.');
  const { app, names } = was, real = WEB.test(app);
  let cursor = was.focus; // where the keyboard is, as far as is sure. After a key it can be anywhere
  const all = steps.map((s, i) => {
    const n = s.n ?? (s.do === 'type' ? cursor : undefined), last = steps[i - 1]?.do === 'key';
    if (n === undefined && !(s.do === 'key' || (s.do === 'type' && last))) throw new Error(`Step ${i + 1} needs a number. Nothing was done yet.`);
    if (n !== undefined && !names.has(n)) throw new Error(`There is no ${n} in reading ${reading}. Nothing was done yet.`);
    cursor = s.do === 'key' ? undefined : n; return { ...s, n };
  });
  const name = lastStep(all, names, app) || (final ? 'the last step' : '');
  if (name && !(await may?.(name))) return 'The owner said no. Stop, and leave it as it is.';
  let headed = 0;
  const job = (s) => ({ command: { click: 'click', double: 'double-click', select: 'select', scroll: 'scroll', type: 'type', fill: 'set-value', focus: 'click', key: 'press' }[s.do], args: s.do === 'key' ? { combo: s.text, app } : { ref_id: `@${was.id}:e${s.n}`, ...(s.do === 'type' ? { text: s.text } : ['fill', 'select'].includes(s.do) ? { value: s.text } : s.do === 'scroll' ? { direction: s.text === 'up' ? 'up' : 'down', amount: 8 } : {}) } });
  /** Steps in one go. Gives back how many worked and, if not all, why. The real mouse only for one that was not sent the first time. */
  const run = async (list) => {
    for (let at = 0, h = false; at < list.length;) {
      const part = h ? [list[at]] : list.slice(at), r = await ask([...(h ? ['--headed'] : []), 'batch', '--stop-on-error', JSON.stringify(part.map(job))], signal), res = r.data?.results ?? r.data, bad = Array.isArray(res) ? res.findIndex((x) => !x.ok) : -1;
      if (!Array.isArray(res) && !r.ok) return { did: at, why: failed(r.error) };
      if (bad < 0) { at += part.length; h = false; continue; }
      at += bad; if (!h && res[bad].error?.disposition?.delivery === 'not_delivered' && headed++ < 6) { h = true; continue; }
      return { did: at, why: failed(res[bad].error) };
    }
    return { did: list.length };
  };
  const wrote = [], isText = (s) => ['type', 'fill'].includes(s.do), byHand = (s) => touch && (s.do === 'key' || (isText(s) && (real || s.n === undefined))); let ahead = false;
  for (let i = 0; i < all.length;) {
    const s = all[i]; let did = 0, why;
    if (byHand(s)) try {
      if (!ahead) { await front?.(app); ahead = true; }
      if (s.n !== undefined) { ({ why } = await run([{ do: 'focus', n: s.n }])); if (why) throw why; await sleep(80); if (s.do === 'fill') await touch({ act: 'key', text: process.platform === 'darwin' ? 'cmd+a' : 'ctrl+a' }); }
      await touch({ act: s.do === 'key' ? 'key' : 'type', text: s.text }); await sleep(s.do === 'key' ? 150 : 60); did = 1;
    } catch (e) { why = e; } else { let end = i; while (end < all.length && !byHand(all[end])) end += 1; ({ did, why } = await run(all.slice(i, end))); }
    for (const x of all.slice(i, i + did)) if (isText(x) && x.n !== undefined) wrote.push([names.get(x.n), squash(x.text).slice(0, 40)]);
    i += did;
    if (why) { const after = await read(app, signal).catch(() => null); return `Step ${i + 1} did not work: ${why.message}.${i ? ` Steps 1 to ${i} are done.` : ''}${after ? `\nNow:\n${after.text}` : ''}`; }
  }
  await sleep(150);
  const after = await read(app, signal), lost = wrote.filter(([who, t]) => { const v = [...after.names].filter(([, x]) => x === who).map(([n]) => after.vals.get(n)); return t && v.length && v.every((x) => x !== undefined && !squash(x).includes(t)); });
  return `Done.${lost.length ? ` But the text is not in ${lost.map(([w]) => `"${w}"`).join(' and ')}: look at the screen and type it with use_screen.` : ''} Now:\n${after.text}`;
}
return { read, act, seen: () => now };
}
