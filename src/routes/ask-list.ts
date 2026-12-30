// A send list in ACX Details: the owner pastes people (a name with a phone number or an email) and the message
// for each, and one press sends them one at a time from the laptop. The numbers need not be saved: a new
// WhatsApp chat is opened through the same link a person follows from wa.me (the `new_chat` job the checkout
// reminders use). Who gets what comes from the owner's own typed words, kept here, never from the model.
import { all, clip, parseJson, run, uid } from '../lib/db';
import { sha256Hex } from '../lib/crypto';
import { logEvent } from '../lib/events';
import { bad, json, type Router } from '../lib/http';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR, MIN } from '../lib/time';
import { canStartChats } from '../lib/version';
import { emptyTarget, enqueueStatements } from '../pipeline/outbox';
import { toE164 } from '../shopify/phone';

export const LIST_KEY = 'ask_list:';
/** The ref_id of every job of a list starts with this (src/pipeline/outbox.ts sends them one at a time). */
export const LIST_REF = 'asklist:';
export const MAX_LIST = 30;
const MAX_MESSAGE = 3000;
const SUBJECT = 'A quick message from ACX Ebikes';
/** Between two WhatsApp messages of a list: slow on purpose, new chats in a burst get a number banned. */
const GAP_MS = 120_000;

/** note: a caution the owner wrote in brackets at the end of the line (the row starts unticked). info: what Claude's lists say after the number (country, product, price), shown and nothing more. */
export interface ListEntry { name: string; phone: string | null; email: string | null; note: string; info?: string; message: string; problem: string }
export interface ListRow extends ListEntry { flag: string; blocked: boolean; job?: string; at?: number }
interface SavedList { id: string; at: number; rows: ListRow[] }

// A space or a dot inside a number has a digit after it. "+44 7700 900111. 3000W bundle" used to be read as one long wrong number.
const PHONE = /\+?\d(?:[\d()-]|[ \t\u00A0.](?=[\d(])){5,20}\d/;
/** Words that start a line of a message, never a person's name ("Order 12345678. It ships Monday"). */
const NOT_A_NAME = /^(?:order|kit|bundle|battery|tracking|ref|code|link|tel|phone|call|whatsapp|total|price|invoice)\b/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const plain = (t: string) => t.replace(/\s*[\u2014\u2013]\s*/g, ', ').trim();

const LABEL = /\b(?:e-?mail|whats\s?app|phone|tel|mobile|number)\b[.:]?/gi;
/** A phone number inside a message: it starts with + or 0 and has nine digits or more. A date or a price does not. */
const OTHER_PHONE = /(?<![\w/-])(?:\+|0)\d(?:[ \t\u00A0.()-]?\d){7,14}(?!\d)/g;
const LEAK = 'This message has an email or a number in it that is not theirs. Read it before you tick it';

/** Words of a sentence, never of a name: "call us on 07..." is a line of a message, not a person. */
const SENTENCE_WORD = /^(?:us|on|at|call|message|text|me|you|your|our|or|is|the|to|here|link)$/i;

/** "Sam Rider, +44 7700 900111 (check stock first)" or "Sam, email sam@example.com": a person, not a sentence. */
function header(line: string, country: string): Omit<ListEntry, 'message'> | null {
  // A comma or a full stop left at the end of the line is not part of the number: with one there the person was
  // missed, and their line and message went into the message of the person above.
  const tidy = (t: string) => t.trim().replace(/[\s,;:.]+$/, '');
  // "1. Sam Rider ..." or "- Sam Rider ...": the list mark is not part of the name.
  let s = tidy(line).replace(/^\s*(?:\d{1,2}[.)]|[-•*])\s+(?=\p{L})/u, '');
  if (!s || s.length > 400) return null;
  let note = ''; let info = '';
  s = tidy(s.replace(/\(([^()]{1,300})\)?\s*$/, (_m, n: string) => { note = n.trim(); return ''; }));
  const em = EMAIL.exec(s);
  const ph = em ? null : PHONE.exec(s);
  const hit = em ?? ph;
  if (!hit || (ph && hit[0].replace(/\D/g, '').length < 7)) return null;
  // The way Claude writes its lists: "Sam Rider (Spain), +44 7700 900111. 3000W bundle, 27.5, about £700."
  // A name in capitals, the number, then a note about the person. The note is kept out of the name and out of the message.
  // "Sam Rider, email sam@example.com. Back for a fifth time": the word email is a label, not part of the name. With it
  // left in, the person was not seen and their line and message went to the person above.
  let lead = s.slice(0, hit.index).replace(LABEL, ' ').replace(/\s+$/, ''); let rest = s.slice(hit.index + hit[0].length);
  const tail = /^\s*[.,;:|-]\s+(\S.*)$/.exec(rest);
  const words = lead.replace(/\([^()]*\)/g, ' ').replace(/[\s,:;|•*\-.]+/g, ' ').trim().split(' ').filter(Boolean);
  // Capitals as a name is written, or any letters when the line is plainly built like a list row: a bracket or a
  // comma between the name and the number. (A name typed in small letters or in another script was not seen as a
  // person, and that person's line and message went to the person above.)
  const built = /[),]\s*$/.test(lead);
  const named = words.length >= 1 && words.length <= 5 && !NOT_A_NAME.test(words[0]!) && !words.some((w) => SENTENCE_WORD.test(w))
    && (words.every((w) => /^\p{Lu}/u.test(w) || /^(?:de|van|der|den|von|la|le|el|al|bin|da|di|du|o)$/.test(w)) || (built && words.every((w) => /^\p{L}[\p{L}'’.-]*$/u.test(w))));
  const tailed = Boolean(tail) && named;
  if (tailed) {
    lead = lead.replace(/\(([^()]{1,80})\)/g, (_m, n: string) => { info = n.trim(); return ' '; });
    info = [info, tail![1]!.trim()].filter(Boolean).join('. ').slice(0, 300); rest = '';
  }
  const name = `${lead} ${rest}`
    .replace(LABEL, ' ')
    .replace(/^[\s,:;|•*\-\d.)]+|[\s,:;|•*\-.]+$/g, '').replace(/\s+/g, ' ');
  // A line of a message that happens to hold a number ("call us on 07...") is not a person.
  const edge = tailed || hit.index === 0 || hit.index + hit[0].length === s.length || s.slice(0, hit.index).trim().length <= 3;
  // The number or email stands at the start or the end of the line, as in a list. In the middle it is a sentence.
  if (!edge) return null;
  if (name.length > 50 || name.split(' ').length > 5 || /[!?]/.test(name) || name.split(' ').some((w) => SENTENCE_WORD.test(w))) return null;
  const phone = ph ? toE164(hit[0], null, country) : null;
  return { name, phone, email: em ? hit[0].toLowerCase() : null, note, info, problem: ph && !phone ? 'That number does not look complete' : '' };
}

/** The people in a pasted list, each with the message written under their line. Empty when the text is not a list. */
export function parseSendList(text: string, country = 'GB'): ListEntry[] {
  const out: ListEntry[] = [];
  let cur: (Omit<ListEntry, 'message'> & { lines: string[] }) | null = null;
  const close = () => { if (cur) out.push({ name: cur.name, phone: cur.phone, email: cur.email, note: cur.note, info: cur.info, problem: cur.problem, message: plain(cur.lines.join('\n')).slice(0, MAX_MESSAGE) }); };
  for (const line of text.split(/\r?\n/)) {
    const h = header(line, country);
    if (h) { close(); cur = { ...h, lines: [] }; } else if (cur) cur.lines.push(line.trimEnd());
  }
  close();
  // Numbers first and one message under the last of them: that message is for everyone above it too.
  const withWords = out.filter((e) => e.message);
  if (out.length > 1 && withWords.length === 1 && withWords[0] === out[out.length - 1]) for (const e of out) e.message = withWords[0]!.message;
  // The last line of defence: a person the lines above did not see is still inside the message of the one before, with
  // their email or number. That row starts unticked with a warning, so one customer's details never go to another unread.
  for (const e of out) {
    const digits = (v: string) => v.replace(/\D/g, '').replace(/^0+/, '');
    // "Call us on 07..." and "email us at ..." are the shop's own details, not another customer's.
    const ours = (m: RegExpMatchArray) => /\b(?:us|me)\s+(?:on|at)\s*$/i.test(e.message.slice(0, m.index));
    const others = [...e.message.matchAll(new RegExp(EMAIL.source, 'g'))].some((m) => m[0].toLowerCase() !== e.email && !ours(m))
      || [...e.message.matchAll(OTHER_PHONE)].some((m) => !ours(m) && (!e.phone || !digits(e.phone).endsWith(digits(m[0]))));
    if (others) e.note = [e.note, LEAK].filter(Boolean).join('. ');
  }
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

/** When each message goes: from the moment the owner presses Send, in the order of the list, two minutes apart (the owner, 2026-12-28: no waiting for morning). An email (no phone) goes at once. */
export function sendTimes(phones: (string | null)[], now: number): number[] {
  let next = now;
  return phones.map((p) => { if (!p) return now; const at = next; next += GAP_MS; return at; });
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
export function listBlock(rows: ListRow[], earlier = false): string {
  return [
    `# Send list (${rows.length} ${rows.length === 1 ? 'person' : 'people'}, read from the owner's own message${earlier ? ', already started' : ''})`,
    earlier
      ? 'The owner pasted this list earlier and has already pressed Send on it. How each message is going is in your own turn above ("Right now: ..."): answer from that. Never write that nothing was sent, never offer this list again and never write that you are sending or have sent anything yourself.'
      : 'The screen shows this list under your answer with every message and one Send button. Nothing has been sent and you send nothing: never write that you are sending, have sent or will send them. Say the list is ready below and that they go out when the owner presses Send. You do not open or read any chat for it: leave read_chat, send_channel and send_message empty unless the list has no messages. After the press they go out one at a time from the laptop, starting at once and two minutes apart, to numbers that are not saved too.',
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
    // The laptop's own words for a try that did not work (written for the owner, numbers masked), so the card says what is in the way.
    const said = clip((j.last_error ?? '').replace(/^[a-z_]+:\s*/, '').replace(/\+?\d[\d\s-]{5,}\d/g, 'that number'), 140);
    if (j.status === 'pending' || j.status === 'review') return { state: 'waiting', at: j.not_before, why: said ? `Tried and will try again. ${said}` : '' };
    if (j.status === 'cancelled') return { state: 'stopped', at: null, why: '' };
    const code = (j.last_error ?? '').split(':')[0]!;
    return { state: 'failed', at: null, why: j.status === 'expired' ? 'It was not sent in time' : WHY[code] ?? (said || 'WhatsApp on the laptop could not send it') };
  });
}

/** Why the WhatsApp messages of a list are not moving, in the owner's words. Empty when a laptop that can send them is online. */
async function holdOf(db: D1Database, states: RowState[], now: number): Promise<string> {
  if (!states.some((s) => s.state === 'waiting')) return '';
  const online = await all<{ version: string | null; status: string | null }>(db, 'SELECT version, status FROM devices WHERE revoked_at IS NULL AND last_seen_at > ?', now - 2 * MIN);
  if (!online.length) return 'No laptop is online right now. They go out when one is, with WhatsApp open.';
  if ((await getSettings(db)).channels.whatsapp.mode === 'off') return 'WhatsApp is switched off for the agent, so WhatsApp messages wait. Switch it on in Settings.';
  // The laptop is on but its WhatsApp tab is closed or signed out: nothing is handed to it, and the card used to say nothing.
  const ready = (d: { status: string | null }) => parseJson<{ channels?: Record<string, { state?: string }> }>(d.status, {}).channels?.whatsapp?.state === 'ready';
  if (!online.some(ready)) return 'WhatsApp Web is not open and signed in on the laptop. Open it and these go out by themselves.';
  if (!online.some((d) => canStartChats(d.version))) return `The laptop has an older extension (${online[0]!.version || 'unknown'}). It cannot message new numbers. Put the new extension on it and these go out by themselves.`;
  return '';
}
const answer = async (db: D1Database, list: SavedList, now: number) => {
  const states = await statesOf(db, list);
  // Only WhatsApp rows wait on the WhatsApp tab.
  return { states, hold: await holdOf(db, states.filter((_s, i) => list.rows[i]?.phone), now) };
};

export function registerList(r: Router): void {
  // The owner pressed Send on a list. Who it goes to is what was read from their message, the words may have been changed on the card.
  r.post('/api/ask/send-list', 'owner', async (c) => {
    const body = await c.body<{ list?: unknown; items?: unknown }>(200_000);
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
    if (settings.channels.whatsapp.mode === 'off' && good.some((it) => list.rows[it.i]!.phone)) throw bad('whatsapp_off', 'WhatsApp is switched off for the agent, so these would never go out. Switch it on in Settings first. Nothing was sent.');
    const times = sendTimes(good.map((it) => list.rows[it.i]!.phone), c.now);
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
    return json({ ok: true, queued, rows: list.rows.map((x) => ({ flag: x.flag })), ...(await answer(c.db, list, c.now)) });
  });

  // Where each message of a list is. The screen asks while one is still on its way.
  r.get('/api/ask/list/:id', 'owner', async (c) => {
    const list = await loadList(c.db, c.params.id, c.now);
    return json(list ? await answer(c.db, list, c.now) : { states: [], hold: '' });
  });

  // Stop the rest: what has not gone out yet is taken off the queue.
  r.post('/api/ask/list/:id/stop', 'owner', async (c) => {
    const list = await loadList(c.db, c.params.id, c.now);
    if (!list) throw bad('not_found', 'That list is too old.');
    const ids = list.rows.map((x) => x.job).filter((j): j is string => Boolean(j));
    const stopped = ids.length ? await run(c.db, `UPDATE outbox SET status = 'cancelled', last_error = 'stopped by the owner' WHERE status = 'pending' AND id IN (${ids.map(() => '?').join(',')})`, ...ids) : 0;
    return json({ ok: true, stopped, ...(await answer(c.db, list, c.now)) });
  });
}
