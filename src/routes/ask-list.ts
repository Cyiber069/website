// A send list in ACX Details: the owner pastes people (a name with a phone number or an email) and the message
// for each, and one press sends them one at a time from the laptop. The numbers need not be saved: a new
// WhatsApp chat is opened through the same link a person follows from wa.me (the `new_chat` job the checkout
// reminders use). Who gets what comes from the owner's own typed words, kept here, never from the model.
import { all, run, uid } from '../lib/db';
import { sha256Hex } from '../lib/crypto';
import { logEvent } from '../lib/events';
import { bad, json, type Router } from '../lib/http';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR } from '../lib/time';
import { emptyTarget, enqueueStatements } from '../pipeline/outbox';
import { toE164 } from '../shopify/phone';

export const LIST_KEY = 'ask_list:';
/** The ref_id of every job of a list starts with this (src/pipeline/outbox.ts sends them one at a time). */
export const LIST_REF = 'asklist:';
export const MAX_LIST = 30;
const MAX_MESSAGE = 3000;
const SUBJECT = 'A quick message from ACX Ebikes';
/** Between two WhatsApp messages of a list, in seconds: slow on purpose, new chats in a burst get a number banned. */
const GAP_S: [number, number] = [90, 150];

export interface ListEntry { name: string; phone: string | null; email: string | null; note: string; message: string; problem: string }
export interface ListRow extends ListEntry { flag: string; blocked: boolean; job?: string; at?: number }
interface SavedList { id: string; at: number; rows: ListRow[] }

const PHONE = /\+?\d[\d\s().-]{5,20}\d/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const plain = (t: string) => t.replace(/\s*[\u2014\u2013]\s*/g, ', ').trim();

/** "Logan Fowlke, +44 7384 299909 (check stock first)" or "Sam, email sam@x.com": a person, not a sentence. */
function header(line: string, country: string): Omit<ListEntry, 'message'> | null {
  let s = line.trim();
  if (!s || s.length > 400) return null;
  let note = '';
  s = s.replace(/\(([^()]{1,300})\)?\s*$/, (_m, n: string) => { note = n.trim(); return ''; }).trim();
  const em = EMAIL.exec(s);
  const ph = em ? null : PHONE.exec(s);
  const hit = em ?? ph;
  if (!hit || (ph && hit[0].replace(/\D/g, '').length < 7)) return null;
  const name = `${s.slice(0, hit.index)} ${s.slice(hit.index + hit[0].length)}`
    .replace(/\b(?:e-?mail|whats\s?app|phone|tel|mobile|number)\b\.?/gi, ' ')
    .replace(/^[\s,:;|•*\-\d.)]+|[\s,:;|•*\-.]+$/g, '').replace(/\s+/g, ' ');
  // A line of a message that happens to hold a number ("call us on 07...") is not a person.
  const edge = hit.index === 0 || hit.index + hit[0].length === s.length || s.slice(0, hit.index).trim().length <= 3;
  // The number or email stands at the start or the end of the line, as in a list. In the middle it is a sentence.
  if (!edge) return null;
  if (name.length > 50 || name.split(' ').length > 5 || /[!?]/.test(name) || /\b(?:us|on|at|call|message|text|me|you|your|our|or|is|the|to|here|link)\b/i.test(name)) return null;
  const phone = ph ? toE164(hit[0], null, country) : null;
  return { name, phone, email: em ? hit[0].toLowerCase() : null, note, problem: ph && !phone ? 'That number does not look complete' : '' };
}

/** The people in a pasted list, each with the message written under their line. Empty when the text is not a list. */
export function parseSendList(text: string, country = 'GB'): ListEntry[] {
  const out: ListEntry[] = [];
  let cur: (Omit<ListEntry, 'message'> & { lines: string[] }) | null = null;
  const close = () => { if (cur) out.push({ name: cur.name, phone: cur.phone, email: cur.email, note: cur.note, problem: cur.problem, message: plain(cur.lines.join('\n')).slice(0, MAX_MESSAGE) }); };
  for (const line of text.split(/\r?\n/)) {
    const h = header(line, country);
    if (h) { close(); cur = { ...h, lines: [] }; } else if (cur) cur.lines.push(line.trimEnd());
  }
  close();
  // The same person twice is messaged once.
  const seen = new Set<string>();
  return out.filter((e) => { const k = e.phone ?? e.email ?? `?${e.name}${seen.size}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, MAX_LIST);
}

/** One message for every number or email in `to` (the model's fields). Only addresses the owner typed themselves count. */
export function sameForAll(to: string, message: string, owned: string, country = 'GB'): ListEntry[] {
  const ownedDigits = owned.replace(/\D/g, '');
  const hits = [...to.matchAll(new RegExp(`${EMAIL.source}|${PHONE.source}`, 'g'))].map((m) => m[0]);
  const out: ListEntry[] = [];
  for (const raw of hits.slice(0, MAX_LIST)) {
    const email = raw.includes('@') ? raw.toLowerCase() : null;
    const phone = email ? null : toE164(raw, null, country);
    const typed = email ? owned.toLowerCase().includes(email) : ownedDigits.includes(raw.replace(/\D/g, '').replace(/^0+/, ''));
    if (!typed || out.some((e) => (e.phone ?? e.email) === (phone ?? email))) continue;
    out.push({ name: '', phone, email, note: '', message: plain(message).slice(0, MAX_MESSAGE), problem: email || phone ? '' : 'That number does not look complete' });
  }
  return out;
}

// Rough clock offsets from UTC by country code, in hours, for "is it night there". shortcut: no summer time and one
// offset a country, so the window below is an hour or two off at the edges. Use real time zones if that matters.
const OFFSETS: Record<string, number> = { '1': -6, '44': 0, '353': 0, '351': 0, '61': 10, '64': 12, '27': 2, '972': 2, '971': 4, '91': 5.5, '65': 8, '81': 9 };
const offsetOf = (phone: string | null): number => { const d = (phone ?? '').replace(/\D/g, ''); for (const n of [3, 2, 1]) { const o = OFFSETS[d.slice(0, n)]; if (o !== undefined) return o; } return phone ? 1 : 0; };
/** `now` when it is 9:00 to 21:00 where that number is, else the next 9:00 there. */
export function daytimeFor(phone: string | null, now: number): number {
  const local = now + offsetOf(phone) * HOUR;
  const hour = new Date(local).getUTCHours();
  if (hour >= 9 && hour < 21) return now;
  const d = new Date(local);
  const nine = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (hour >= 21 ? 1 : 0), 9);
  return nine - offsetOf(phone) * HOUR;
}

/**
 * When each message goes. Someone for whom it is day goes now and never waits behind someone for whom it is night
 * (the owner's first list, 2026-12-28: a US and an Australian number were held until the UK woke up). Two WhatsApp
 * messages are never closer than a gap. An email (no phone) is not spaced.
 */
export function sendTimes(phones: (string | null)[], now: number, daytime: boolean, gap = () => Math.round((GAP_S[0] + Math.random() * (GAP_S[1] - GAP_S[0])) * 1000)): number[] {
  const out = phones.map((p) => (daytime ? daytimeFor(p, now) : now));
  let next = 0;
  for (const i of phones.map((_, n) => n).filter((n) => phones[n]).sort((a, b) => out[a]! - out[b]! || a - b)) {
    out[i] = Math.max(out[i]!, next);
    next = out[i]! + gap();
  }
  return out;
}

/** Keep the list and say what the dashboard knows about each person: Do not contact, or a chat that is already there. */
export async function saveList(db: D1Database, entries: ListEntry[], now: number): Promise<{ id: string; rows: ListRow[] }> {
  const keys = entries.flatMap((e) => [e.phone, e.email]).filter((k): k is string => Boolean(k));
  const known = keys.length ? await all<{ phone: string | null; email: string | null; opted_out: number; chats: number }>(db,
    `SELECT ct.phone, ct.email, ct.opted_out, (SELECT COUNT(*) FROM conversations c WHERE c.contact_id = ct.id) AS chats FROM contacts ct
      WHERE ct.phone IN (${keys.map(() => '?').join(',')}) OR ct.email IN (${keys.map(() => '?').join(',')})`, ...keys, ...keys) : [];
  const rows: ListRow[] = entries.map((e) => {
    const hit = known.filter((k) => (e.phone && k.phone === e.phone) || (e.email && k.email === e.email));
    const blocked = hit.some((k) => k.opted_out === 1);
    return { ...e, blocked, flag: blocked ? 'Marked Do not contact' : hit.some((k) => k.chats > 0) ? 'Already has a chat with us' : '' };
  });
  const id = uid('al');
  await setState(db, LIST_KEY + id, { id, at: now, rows } satisfies SavedList);
  return { id, rows };
}

async function loadList(db: D1Database, id: unknown, now: number): Promise<SavedList | null> {
  if (typeof id !== 'string' || !/^al_[0-9a-z]+$/.test(id)) return null;
  const list = await getState<SavedList | null>(db, LIST_KEY + id, null);
  return list && now - list.at < 3 * DAY ? list : null;
}

/** The list as facts for the model, so its answer fits the card the screen shows. */
export function listBlock(rows: ListRow[]): string {
  return [
    `# Send list (${rows.length} ${rows.length === 1 ? 'person' : 'people'}, read from the owner's own message)`,
    'The screen shows this list under your answer with every message and one Send button. You do not open or read any chat for it: leave read_chat, send_channel and send_message empty unless the list has no messages. After the press they go out one at a time from the laptop, about two minutes apart, to numbers that are not saved too. People for whom it is night get theirs at 9 in the morning their time unless the owner unticks that.',
    'In "reply": one or two short lines that say the list is ready below, then only what the owner should fix or think about first (a wrong link, a claim you cannot back from the knowledge, someone who asked to be left alone, a note in the list). Never repeat the messages.',
    ...rows.map((r, i) => `${i + 1}. ${r.name || 'No name'}, ${r.phone ?? r.email ?? 'no number'}${r.note ? `. Note in the list: ${r.note}` : ''}${r.flag ? `. ${r.flag}` : ''}${r.problem ? `. ${r.problem}` : ''}${r.message ? '' : '. No message under this name'}`),
  ].join('\n');
}

const WHY: Record<string, string> = {
  not_on_whatsapp: 'This number is not on WhatsApp', invalid_number: 'That is not a full phone number', thread_not_found: 'WhatsApp could not open a chat with this number',
};
type RowState = { state: 'new' | 'waiting' | 'sending' | 'sent' | 'failed' | 'stopped'; at: number | null; why: string };

async function statesOf(db: D1Database, list: SavedList): Promise<RowState[]> {
  const ids = list.rows.map((r) => r.job).filter((j): j is string => Boolean(j));
  const jobs = ids.length ? await all<{ id: string; status: string; not_before: number; sent_at: number | null; last_error: string | null }>(db,
    `SELECT id, status, not_before, sent_at, last_error FROM outbox WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
  return list.rows.map((r) => {
    const j = jobs.find((x) => x.id === r.job);
    if (!r.job) return { state: 'new', at: null, why: '' };
    if (!j) return { state: 'failed', at: null, why: 'It is no longer in the queue' };
    if (j.status === 'sent') return { state: 'sent', at: j.sent_at, why: '' };
    if (j.status === 'leased') return { state: 'sending', at: null, why: '' };
    if (j.status === 'pending' || j.status === 'review') return { state: 'waiting', at: j.not_before, why: '' };
    if (j.status === 'cancelled') return { state: 'stopped', at: null, why: '' };
    const code = (j.last_error ?? '').split(':')[0]!;
    return { state: 'failed', at: null, why: j.status === 'expired' ? 'The laptop was off for too long' : WHY[code] ?? 'WhatsApp on the laptop could not send it' };
  });
}

export function registerList(r: Router): void {
  // The owner pressed Send on a list. Who it goes to is what was read from their message, the words may have been changed on the card.
  r.post('/api/ask/send-list', 'owner', async (c) => {
    const body = await c.body<{ list?: unknown; daytime?: unknown; items?: unknown }>(200_000);
    const list = await loadList(c.db, body.list, c.now);
    if (!list) throw bad('not_found', 'That list is too old. Paste it again. Nothing was sent.');
    if (list.rows.some((x) => x.job)) throw bad('already_sent', 'That list was already started.');
    const settings = await getSettings(c.db);
    if (!settings.agent.enabled) throw bad('agent_off', 'The agent is switched off, so the laptop sends nothing. Switch it on first. Nothing was sent.');
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, MAX_LIST).map((raw) => {
      const it = (raw ?? {}) as { i?: unknown; message?: unknown; subject?: unknown };
      return { i: Number(it.i), message: plain(typeof it.message === 'string' ? it.message : '').slice(0, MAX_MESSAGE), subject: plain(typeof it.subject === 'string' ? it.subject : '').slice(0, 150) };
    }).filter((it, n, arr) => Number.isInteger(it.i) && list.rows[it.i] && arr.findIndex((x) => x.i === it.i) === n);
    const queue: { i: number; id: string; at: number; last: number }[] = [];
    const statements: D1PreparedStatement[] = [];
    const good = items.filter((it) => { const row = list.rows[it.i]!; return !row.blocked && !row.problem && it.message && (row.phone || row.email); });
    const times = sendTimes(good.map((it) => list.rows[it.i]!.phone), c.now, body.daytime !== false);
    for (const [k, it] of good.entries()) {
      const row = list.rows[it.i]!;
      const at = times[k]!;
      // The same words to the same person queue once, also from a list pasted a second time.
      const q = enqueueStatements(c.db, {
        channel: row.phone ? 'whatsapp' : 'gmail', kind: 'new_chat', source: 'manual', ref_id: `${LIST_REF}${list.id}:${it.i}`,
        dedupe_key: `${LIST_REF}${row.phone ?? row.email}:${(await sha256Hex(it.message)).slice(0, 16)}`,
        target: emptyTarget({ phone: row.phone, email: row.phone ? null : row.email, title: row.name || null, subject: row.phone ? null : it.subject || SUBJECT }),
        parts: [it.message], not_before: at, expires_at: at + 12 * HOUR, pacing: { delay_ms: 0, typing_cps: 0 },
      });
      statements.push(...q.statements);
      queue.push({ i: it.i, id: q.id, at, last: statements.length - 1 });
    }
    if (!queue.length) throw bad('missing_field', 'There is nobody to send to: tick at least one person who has a message.');
    const results = await c.db.batch(statements);
    let queued = 0;
    for (const q of queue) {
      const row = list.rows[q.i]!;
      if ((results[q.last]?.meta?.changes ?? 0) > 0) { row.job = q.id; row.at = q.at; queued++; } else row.flag = 'These exact words already went to this person';
    }
    await setState(c.db, LIST_KEY + list.id, list);
    if (queued) await logEvent(c.db, { type: 'ask_send', channel: 'whatsapp', message: `You started a send list of ${queued} from ACX Details. They go out one at a time from the laptop.` });
    return json({ ok: true, queued, rows: list.rows.map((x) => ({ flag: x.flag })), states: await statesOf(c.db, list) });
  });

  // Where each message of a list is. The screen asks while one is still on its way.
  r.get('/api/ask/list/:id', 'owner', async (c) => {
    const list = await loadList(c.db, c.params.id, c.now);
    return json(list ? { states: await statesOf(c.db, list) } : { states: [] });
  });

  // Stop the rest: what has not gone out yet is taken off the queue.
  r.post('/api/ask/list/:id/stop', 'owner', async (c) => {
    const list = await loadList(c.db, c.params.id, c.now);
    if (!list) throw bad('not_found', 'That list is too old.');
    const ids = list.rows.map((x) => x.job).filter((j): j is string => Boolean(j));
    const stopped = ids.length ? await run(c.db, `UPDATE outbox SET status = 'cancelled', last_error = 'stopped by the owner' WHERE status = 'pending' AND id IN (${ids.map(() => '?').join(',')})`, ...ids) : 0;
    return json({ ok: true, stopped, states: await statesOf(c.db, list) });
  });
}
