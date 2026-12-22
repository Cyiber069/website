// Every past chat as one text file on this laptop, so Jarvis can go into any of them by name.
//   * claude.ai chats: from the export Claude emails you (conversations.json, inside a zip). They stay in <home>/chats.
//   * ChatGPT chats: the same way, from its own export.
//   * Claude Code sessions on this laptop: read live, nothing to import.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const day = (d) => String(d ?? '').slice(0, 10);
const partText = (m) => {
  const blocks = (Array.isArray(m.content) ? m.content : []).filter((b) => b?.type === 'text' && b.text).map((b) => b.text).join('\n');
  const files = [...(m.attachments || []), ...(m.files || [])].map((f) => f.file_name).filter(Boolean);
  return `${blocks || m.text || ''}${files.length ? `\n[files: ${files.join(', ')}]` : ''}`.trim();
};

/** A ChatGPT chat is a tree with every rewritten answer in it: this is the branch the owner ended on. */
function fromChatGpt({ mapping, current_node: last }) {
  const out = [], seen = new Set();
  for (let id = last ?? Object.keys(mapping).at(-1); mapping[id] && !seen.has(id); id = mapping[id].parent) {
    seen.add(id);
    const m = mapping[id].message, text = (m?.content?.parts || []).filter((p) => typeof p === 'string').join('\n').trim();
    if (text && ['user', 'assistant'].includes(m.author?.role)) out.unshift([m.author.role === 'user' ? 'OWNER' : 'CHATGPT', text]);
  }
  return out;
}

function jsonFiles(dir, out = []) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) jsonFiles(join(dir, f.name), out);
    else if (/conversations.*\.json$/i.test(f.name)) out.push(join(dir, f.name));
  }
  return out;
}

/** Take in a chat export (the zip, its folder or conversations.json). A chat that was there before is replaced by its newer copy. */
export function importChats(home, from) {
  if (!existsSync(from)) throw new Error(`There is no file at ${from}`);
  const dir = join(home, 'chats');
  mkdirSync(dir, { recursive: true });
  let tmp = '';
  try {
    let files = [from];
    if (statSync(from).isDirectory()) files = jsonFiles(from);
    else if (/\.zip$/i.test(from)) {
      tmp = mkdtempSync(join(tmpdir(), 'jarvis-'));
      execFileSync('tar', ['-xf', from, '-C', tmp]); // the tar on Mac and Windows opens zips
      files = jsonFiles(tmp);
    }
    let n = 0;
    for (const f of files) {
      const list = JSON.parse(readFileSync(f, 'utf8'));
      if (!Array.isArray(list)) continue;
      for (const c of list) {
        const id = String(c.uuid ?? c.conversation_id ?? c.id ?? '').replace(/[^a-z0-9-]/gi, '');
        const lines = c.mapping ? fromChatGpt(c) : (c.chat_messages || []).map((m) => [m.sender === 'human' ? 'OWNER' : 'CLAUDE', partText(m)]).filter(([, t]) => t);
        if (!id || !lines.length) continue;
        writeFileSync(join(dir, `${id}.md`), `${String(c.name || c.title || 'Untitled').replace(/\s+/g, ' ')}\n${day(c.updated_at || c.created_at || new Date((c.update_time || c.create_time || 0) * 1000).toISOString())}\n\n${lines.map(([w, t]) => `${w}: ${t}`).join('\n\n')}\n`);
        n += 1;
      }
    }
    if (!n) throw new Error('No chats were found in that file. It should be the export zip from Claude or ChatGPT, with conversations.json in it.');
    return n;
  } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); }
}

/** What else is in a Claude export: what Claude itself remembers and the projects. As notes for the memory. */
export function extras(dir) {
  const out = [], open = (name) => { const f = readdirSync(dir, { recursive: true }).map(String).find((x) => x.split(/[\\/]/).pop() === name); try { return f ? [JSON.parse(readFileSync(join(dir, f), 'utf8'))].flat() : []; } catch { return []; } };
  const names = new Map();
  for (const p of open('projects.json')) {
    if (!p?.name || p.is_starter_project) continue; names.set(p.uuid, p.name);
    const text = [p.description, p.prompt_template, ...(p.docs || []).map((d) => `File ${d.filename}: ${String(d.content ?? '').slice(0, 1500)}`)].filter(Boolean).join('\n').slice(0, 6000);
    if (text.trim()) out.push({ title: `Project ${p.name}`, group: 'business', text });
  }
  for (const m of open('memories.json')) {
    if (typeof m?.conversations_memory === 'string' && m.conversations_memory.trim()) out.push({ title: 'What Claude knows about me', group: 'me', text: m.conversations_memory.slice(0, 8000) });
    for (const [id, text] of Object.entries(m?.project_memories ?? {})) if (typeof text === 'string' && text.trim()) out.push({ title: `Claude on ${names.get(id) ?? `project ${id.slice(0, 8)}`}`, group: 'business', text: text.slice(0, 6000) });
  }
  return out;
}

const words = (q) => [...new Set(String(q).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])];
/** How well a chat fits the words: its name counts most, then how many of the words are in it. */
function score(ws, title, body) {
  const t = title.toLowerCase(), b = body.toLowerCase();
  return ws.reduce((s, w) => s + (t.includes(w) ? 10 : 0) + (b.includes(w) ? 1 : 0), 0);
}
function around(text, ws) {
  const at = Math.max(0, Math.min(...ws.map((w) => text.toLowerCase().indexOf(w)).filter((i) => i >= 0), text.length) - 60);
  return text.slice(at, at + 220).replace(/\s+/g, ' ').trim();
}

/** The chats that fit best, newest first when they fit the same. No words: the newest ones. sdk: { listSessions } or null. */
export async function findChats(home, q, sdk, limit = 8) {
  const ws = words(q), found = [];
  const dir = join(home, 'chats');
  for (const f of existsSync(dir) ? readdirSync(dir) : []) {
    if (!f.endsWith('.md')) continue;
    const text = readFileSync(join(dir, f), 'utf8');
    const [title, date] = text.split('\n', 2);
    const body = text.slice(title.length + date.length + 2);
    const s = score(ws, title, body);
    if (s || !ws.length) found.push({ id: f.slice(0, -3), title, date, where: 'claude.ai', s, snippet: around(body, ws) });
  }
  for (const x of await (sdk?.listSessions({ limit: 200 }) ?? Promise.resolve([])).catch(() => [])) {
    if (x.cwd?.startsWith(home)) continue; // Jarvis's own talks and agents, those are in the diary
    const title = x.customTitle || x.summary || 'Claude Code session';
    const s = score(ws, title, `${x.firstPrompt || ''} ${x.cwd || ''}`);
    if (s || !ws.length) found.push({ id: `code_${x.sessionId}`, title, date: day(new Date(x.lastModified).toISOString()), where: 'Claude Code on this laptop', s, snippet: String(x.firstPrompt || '').slice(0, 220) });
  }
  return found.sort((a, b) => b.s - a.s || b.date.localeCompare(a.date)).slice(0, limit).map(({ s, ...x }) => x);
}

/** One chat as text, the end of it first: page 1 is the newest part. */
export async function readChat(home, id, page, sdk, size = 24_000) {
  let text;
  if (id.startsWith('code_')) {
    const ms = await sdk.getSessionMessages(id.slice(5));
    text = ms.map((m) => { const c = m.message?.content; const t = typeof c === 'string' ? c : (c || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'); return t ? `${m.type === 'user' ? 'OWNER' : 'CLAUDE'}: ${t}` : ''; }).filter(Boolean).join('\n\n');
  } else {
    const f = join(home, 'chats', `${id.replace(/[^a-z0-9-]/gi, '')}.md`);
    if (!existsSync(f)) return 'There is no chat with that id. Use find_chats first.';
    text = readFileSync(f, 'utf8');
  }
  const pages = Math.max(1, Math.ceil(text.length / size));
  const p = Math.min(Math.max(1, page || 1), pages);
  const to = text.length - (p - 1) * size;
  return `Part ${p} of ${pages}, part 1 is the newest.\n\n${text.slice(Math.max(0, to - size), to)}`;
}
