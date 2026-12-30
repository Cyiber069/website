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
const PHONE = /(?:\+|\(\+?)?\d(?:[\d()-]|[ .](?=[\d(])){5,20}\d/;
const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const plain = (t: string) => t.replace(/\s*[\u2014\u2013]\s*/g, ', ').trim();
/** Marks a phone or a chat app puts around a copied number, which nobody sees. */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
/** First words that start a line of a message or a sign off, never a person's name ("Order 12345678. It ships Monday", "Thanks, Sam"). */
const NOT_A_NAME = /^(?:order|kit|bundle|battery|tracking|ref|code|link|tel|phone|call|whatsapp|total|price|invoice|hi|hey|hello|dear|thanks|thank|regards|cheers|best|kind|helpline|support|office|team|from|to|cc|re|subject|numbers?|contact|delivery|date|ask|send|tell|read|open|check|find|show|did|does|what|who|why|when|how|can|please|reply|answer|write|draft|give|get|is|was)$/i;
/** Words of a sentence, never of a name: "call us on 07..." is a line of a message, not a person. */
const SENTENCE_WORD = /^(?:us|on|at|call|ring|message|text|me|you|your|our|or|is|are|the|to|here|link|for|have|we|if|and|with|by)$/i;
const PARTICLE = /^(?:de|van|der|den|von|la|le|el|al|bin|da|di|du|o|&)$/;
/** A word before the address that says what it is ("email", "WhatsApp:", "mob"): a label, not part of the name. */
const LABEL_END = /[\s,(]*\b(?:by\s+)?(?:e-?mail(?:\s+address)?|whats\s?app(?:\s+(?:no|number))?|wa|phone|telephone|tel|mob(?:ile)?|cell|contact(?:\s+(?:no|number))?|number|no|ph|e|m|t)\)?\s*[.:]?\s*$/i;
const LABEL_START = /^(?:name|e-?mail|whats\s?app|wa|phone|tel|mob(?:ile)?|contact|numbers?|send to|to)\s*:\s*/i;
/** A line that only names a part of the list ("Email:", "Send to:"): not a person and not a line of a message. */
const SECTION = /^(?:whats\s?app|e-?mails?|phones?|numbers?|send to|to|contacts?|people|list)\s*:?$/i;
const DATE = /\d{1,2}[./]\d{1,2}[./]\d{2,4}|\d{4}-\d{1,2}-\d{1,2}/;
const WARN = 'This message has an email or a number in it that is not theirs. Read it before you tick it';
const NO_NAME = 'No name on this line. Check it is a person on your list';
const CHECK = 'Check this is a person on your list and not a line of the message above';
const GREETING = /^[\s"'\u201c]*(?:hi+|hiya|hey+|hello|dear|good\s+(?:morning|afternoon|evening)|morning|afternoon)\b/i;
/** The owner talking to the agent about the people, not words for a customer: "which of these have replied", "tell him ...", "what do I say". */
const TALK_START = /^[\s"']*(?:what|who|which|why|how|when|where|did|does|do|has|have|is|are|can you|could you|will you|would you|should i|shall i|write|draft|tell (?:me|him|her|them)|save|block|find|add|check|read|look|send (?:him|her|them|each)|if not)\b/i;
const TALK_WORD = /\b(?:he|him|his|she|her|hers|(?:each|both|all|any|one|which) of (?:them|these)|(?:chase|message|text|email|tell|ask|call|ring) them|these (?:two|three|four|numbers|people|customers|guys|ones)|this (?:number|guy|customer|one|person)|should i|do i|what are my|tell me|who is (?:this|it|that)|who paid)\b/i;
function ownerTalk(message: string): boolean {
  const lines = message.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length || message.length > 400 || GREETING.test(lines[0]!) || /\bACX\b/i.test(message)) return false;
  return TALK_START.test(lines[0]!) || TALK_START.test(lines[lines.length - 1]!) || TALK_WORD.test(message);
}

type Head = Omit<ListEntry, 'message'> & { weak: boolean; also: string[]; said?: string; loose?: boolean };

/** A list row the way it is typed or pasted from a sheet or a chat: its marks and separators made plain. */
const tidyLine = (line: string) => line.replace(INVISIBLE, '').replace(/https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?phone=)\/?\+?(\d{9,15})\S*/gi, '+$1').replace(/\u2011/g, '-').replace(/[\u00A0\t]/g, (c) => (c === '\t' ? ' | ' : ' '))
  .replace(/\*\*|__|`/g, '').replace(/^\s*(?:>+|#+|-\s*\[[ x]?\])\s*/i, '').replace(/[\u{1F4DE}\u{1F4F1}\u{1F4F2}\u{1F4E7}\u{2709}\u{260E}\u{FE0F}]/gu, ' ')
  .replace(/\s+(?:[\u2014\u2013|\u00B7/@]|-|=>|->)\s+|\s*[\u2014\u2013|\u00B7]\s*/g, ', ').replace(/ {2,}/g, ' ')
  .replace(/^[\s,]+|[\s,;:.]+$/g, '').replace(/^(?:\d{1,2}[.),]|[-\u2022*])\s+(?=[\p{L}+(\d])/u, '').replace(/^[\s,]+/, '');

/** "Sam Rider" out of the words before the address. null: these words are a sentence, not a name. */
function nameOf(raw: string, built: boolean): { name: string; strong: boolean } | null {
  const t = raw.replace(/^[^\p{L}]+|[^\p{L}.]+$/gu, '').replace(/\s+/g, ' ');
  if (!t) return { name: '', strong: false };
  const words = t.split(' ');
  if (words.length > 6 || t.length > 60 || /[!?:;\d]/.test(t)) return null;
  if (NOT_A_NAME.test(words[0]!) && !((words.length > 1 || built) && /^kit$/i.test(words[0]!))) return null;   // Kit is also a first name
  if (words.some((w, i) => SENTENCE_WORD.test(w) && !(i === 0 && w === 'The'))) return null;
  const cap = words.every((w) => /^\p{Lu}/u.test(w) || PARTICLE.test(w));
  // Small letters or another script count as a name only in a line plainly built like a list row (a comma or a bracket before the address).
  const low = built && words.every((w) => /^[\p{L}'\u2019.&-]+$/u.test(w) && !/\p{Lu}/u.test(w));
  return cap || low ? { name: t, strong: cap && (words.length > 1 || built) } : null;
}

/** "Sam Rider (Spain), +44 7700 900111. 3000W bundle (check stock first)" or "Sam, email sam@example.com": a person, not a sentence. */
function header(line: string, country: string, own: string[] = []): Head[] {
  // A line of a pasted chat ("[10:15, 30/12/2026] +44 ...: where is my kit") is somebody talking, not a list row.
  if (/^\s*\[?\d{1,2}:\d{2}/.test(line)) return [];
  const infos: string[] = [];
  // "Order #21035: Sam Rider, ..." and a date on the line are details of the person, not part of the name or the number.
  let s = tidyLine(line).replace(LABEL_START, '').replace(/^order\s*(?:no\.?\s*)?#?\d{3,}\s*[:,.-]?\s*/i, (m) => { infos.push(m.replace(/[\s:,.-]+$/, '')); return ''; })
    .replace(new RegExp(DATE.source, 'g'), (m) => { infos.push(m); return ' '; });
  // A product link at the end of the person's line is a detail. A line that is only a link is not a person.
  const links: string[] = [];
  s = s.replace(/[\s,;:.]*(?:https?:\/\/|www\.)\S+/gi, (m) => { links.push(m.replace(/^[\s,;:.]+/, '')); return ' '; }).replace(/ {2,}/g, ' ').replace(/[\s,;:.]+$/, '');
  if (!s || s.length > 400) return [];
  const isAddress = (t: string) => EMAIL.test(t) || (t.replace(/\D/g, '').length >= 7 && /^[\d\s()+.-]+$/.test(t));
  let note = '';
  // A caution the owner put in brackets at the end of the line. A number in brackets is the number, not a note.
  s = s.replace(/\(([^()]{1,300})\)?\s*$/, (m, n: string) => { if (isAddress(n)) return m; note = n.trim(); return ''; }).replace(/[\s,;:.]+$/, '');
  const em = EMAIL.exec(s);
  const noMail = em ? s.slice(0, em.index) + ' '.repeat(em[0].length) + s.slice(em.index + em[0].length) : s;
  let ph = PHONE.exec(noMail);
  if (ph && (ph[0].replace(/\D/g, '').length < 7 || DATE.test(ph[0]))) ph = null;
  const hits = [em, ph].filter((h): h is RegExpExecArray => Boolean(h)).sort((x, y) => x.index - y.index);
  if (!hits.length) return [];
  const phoneOf = (raw: string) => toE164(raw.replace(/^\(\s*\+/, '+').replace(/[()]/g, ' '), null, country);
  const first = hits[0]!; const last = hits[hits.length - 1]!;
  const lead = s.slice(0, first.index); const rest = s.slice(last.index + last[0].length);
  // Nothing but addresses on the line ("07700 900111, 07700 900222"): each one is a person.
  const all = [...s.matchAll(new RegExp(`${EMAIL.source}|${PHONE.source}`, 'g'))].map((m) => m[0]).filter((v) => v.includes('@') || (v.replace(/\D/g, '').length >= 7 && !DATE.test(v)));
  const bare = s.replace(new RegExp(`${EMAIL.source}|${PHONE.source}`, 'g'), ' ').replace(/\b(?:and|or)\b|[\s,;&()]/gi, '');
  if (all.length > 1 && !bare && !note && new Set(all.map((v) => (v.includes('@') ? 'e' : 'p'))).size === 1) {
    return all.map((v) => { const phone = v.includes('@') ? null : phoneOf(v); return { name: '', phone, email: v.includes('@') ? v.toLowerCase() : null, note: '', info: '', problem: v.includes('@') || phone ? '' : 'That number does not look complete', weak: true, also: [] }; });
  }
  // The words before the address: the name first, then what a comma or a bracket adds (a country, a shop). A label is neither.
  let front = lead.replace(LABEL_END, '').replace(LABEL_END, '');
  const built = /[),]\s*$/.test(lead.replace(LABEL_END, '')) || front.trim() !== lead.trim();
  front = front.replace(/\(([^()]{0,80})\)?/g, (_m, n: string) => { if (n.trim()) infos.push(n.trim()); return ' '; });
  const chunks = front.split(',').map((c) => c.trim()).filter(Boolean);
  let who = nameOf(chunks[0] ?? '', built || chunks.length > 1);
  if (!who) return [];
  // What stands between the name and the address is a detail ("Spain"), never a part of a sentence ("call us on").
  // After a full name it may be a whole remark ("did not finish her order"). After one word it would be a sentence of a message.
  const full = who.name.split(' ').length > 1 && /^\p{Lu}/u.test(who.name);
  for (const c of chunks.slice(1)) { const w = c.split(/\s+/); if (!full && (w.length > 3 || w.some((x) => SENTENCE_WORD.test(x)) || /[!?]/.test(c))) return []; infos.push(c); }
  let tail = rest.replace(/^[\s,;:.|)-]+/, '').trim();
  // "Sam Rider, 07700 900111: Hi Sam, your kit ships Monday" and a table row with the message in its last cell: the words after the address are the message.
  let said = '';
  // A row of a table or a sheet: the last cell is the message when it reads like one, the cells before it are details.
  const cell = /[|\t]/.test(line) ? tidyLine(line.split(/[|\t]/).map((c) => c.trim()).filter(Boolean).pop() ?? '') : '';
  if (/^\s*:/.test(rest)) { said = tail; tail = ''; }
  else if (cell.split(/\s+/).length >= 4 && tail.endsWith(cell) && !EMAIL.test(cell)) { said = cell; tail = tail.slice(0, -cell.length).replace(/[\s,]+$/, ''); }
  // Words straight after the number with nothing between ("Jane 07700 900112 picks up the parcel"): maybe a remark inside a message.
  const loose = Boolean(tail) && !/^\s*[.,;:|(-]/.test(rest);
  if (!who.name) {
    // "07700 900111 Sam Rider, 48V battery" and "sam@example.com (Sam Rider)": the name stands after the address.
    const after = nameOf(tail.split(/[,.]| - /)[0] ?? '', false);
    if (after?.name && /^\p{Lu}/u.test(after.name) && !/\d/.test(after.name)) { who = { name: after.name, strong: false }; tail = tail.slice(after.name.length).replace(/^[\s,;:.|-]+/, ''); }
    else if (note && nameOf(note, false)?.name && /^\p{Lu}/u.test(note) && note.split(' ').length <= 4) { who = { name: note, strong: false }; note = ''; }
    // A sentence with a number at its start ("07700 900999 for anything urgent") is not a person when it is long.
    else if (tail.split(/\s+/).filter(Boolean).length > 8) return [];
  }
  // One word and then a sentence after the number ("Ask 07700 900111 why he has not ordered") is the owner talking, not a list row.
  if (who.name && !who.strong && tail && !/^\s*[.,;:|(-]/.test(rest)) return [];
  if (tail) infos.push(tail);
  infos.push(...links);
  const mine = own.map((o) => o.toLowerCase()).filter(Boolean);
  // The shop's own name or address in a sign off is not somebody to message.
  if (mine.some((o) => who!.name.toLowerCase() === o || (em && em[0].toLowerCase().endsWith(`@${o}`)))) return [];
  const phone = ph ? phoneOf(ph[0]) : null;
  const problem = ph && !phone && !em ? 'That number does not look complete' : '';
  // No plus and no 0 in front: the country is a guess.
  if (ph && phone && !/^[\s(]*(?:\+|0)/.test(ph[0]) && !note) note = `No country code on this number. Read as ${phone}. Check it`;
  return [{ name: who.name, phone, email: em ? em[0].toLowerCase() : null, note, info: infos.join('. ').slice(0, 300), problem, weak: !who.strong || Boolean(problem) || loose, also: hits.map((h) => h[0]), said, loose }];
}

/** True when a message holds an email or a phone number that is not this person's own: most likely the next person on the list, whose line was not seen. */
function strangers(message: string, mine: string[], own: string[], country: string): boolean {
  const text = message.replace(INVISIBLE, '').replace(/\u2011/g, '-').replace(/\u00A0/g, ' ').replace(/https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?phone=)\/?\+?(\d{9,15})\S*/gi, ' +$1 ')
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(new RegExp(DATE.source, 'g'), ' / ');
  const digits = (v: string) => v.replace(/\D/g, '').replace(/^0+/, '').slice(-9);
  const before = (i: number) => text.slice(Math.max(0, text.lastIndexOf('\n', i - 1) + 1, i - 45), i);
  // Only the set phrases right before it are the shop's own details: "call us on 07...", "email us at ...", "our number is ...".
  // ("Sam messaged us on TikTok, 07..." is a person on the list whose line was not seen.)
  const ours = (i: number) => /\b(?:(?:call|ring|phone|text|message|whatsapp|email|contact|reach|find)\s+(?:us|me|the team)\s+(?:on|at)|our\s+(?:number|whatsapp|email|phone)\s+is)\s*:?\s*$/i.test(before(i));
  const shop = own.map((o) => o.toLowerCase()).filter(Boolean);
  for (const m of text.matchAll(new RegExp(EMAIL.source, 'g'))) {
    const e = m[0].toLowerCase();
    if (!mine.includes(e) && !shop.some((o) => e.endsWith(`@${o}`)) && !ours(m.index)) return true;
  }
  for (const m of text.matchAll(/(?:\+|\(\+?)?\d[\d ().-]{6,24}\d/g)) {
    // A real phone number, read as the shop's country or with its own code. A tracking or order number is not one.
    // A real phone number, read as the shop's country or with its own code. A tracking or order number is not one.
    // "order 21035 07700 900222" and "07700 900222. 1000W" are found as one run of digits: the number is a part of it.
    const parts = m[0].split(' ');
    const real = parts.flatMap((_p, k) => parts.slice(k).map((_q, n) => parts.slice(k, k + n + 1).join(' ').replace(/^[.-]+|[.(-]+$/g, ''))).map((v) => {
      const n = v.replace(/\D/g, '');
      if (n.length < 9 || n.length > 15) return null;
      return toE164(v.replace(/^\(\s*\+/, '+').replace(/[()]/g, ' '), null, country) ?? (/^[1-9]\d{10,11}$/.test(n) ? toE164(`+${n}`, null, country) : null);
    }).find(Boolean);
    if (!real || ours(m.index)) continue;
    if (!mine.some((o) => !o.includes('@') && digits(o) === digits(real))) return true;
  }
  return false;
}

/** The people in a pasted list, each with the message written under their line. Empty when the text is not a list. `own`: the shop's name and web address. */
export function parseSendList(text: string, country = 'GB', own: string[] = []): ListEntry[] {
  type Cur = Head & { lines: string[]; late: boolean; unsure: boolean };
  const before: string[] = [];   // what stands above the first person
  const rows: Cur[] = [];
  let cur: Cur | null = null;
  let para: string[] = [];   // the lines since the last empty line or person line
  const drop = (n: number) => { if (cur) cur.lines.splice(cur.lines.length - n, n); };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd().replace(/^\s*>\s?/, '');   // a message written as a quote
    if (!line.trim()) { para = []; if (cur) cur.lines.push(''); continue; }
    if (SECTION.test(tidyLine(line))) { para = []; continue; }
    let heads = header(line, country, own);
    const said: boolean = cur ? cur.lines.some((l: string) => l.trim() !== "") : false;
    if (heads.length === 1 && !heads[0]!.name && cur?.name && !said && !para.length && Boolean(heads[0]!.email) !== Boolean(cur.email) && Boolean(heads[0]!.phone) !== Boolean(cur.phone) && !heads[0]!.problem) {
      // An email on the line under a person's number (or the other way round) is that same person.
      cur.email ??= heads[0]!.email; cur.phone ??= heads[0]!.phone; cur.also.push(...heads[0]!.also); continue;
    }
    if (heads.length && para.length) {
      // A name on its own line, then the number under it ("Sam Rider" / "Phone: 07700 900111"), with at most a few "Order: ..." lines between.
      let country2 = '';
      const top = nameOf(tidyLine(para[0]!).replace(LABEL_START, '').replace(/\(([^()]{0,40})\)/, (_m, n: string) => { country2 = n.trim(); return ' '; }).replace(/[\s:]+$/, ''), false);
      const fields = para.slice(1).every((l) => /^[\s\-*\u2022]*[\p{L} ]{2,20}:\s*\S/u.test(l));
      if (heads.length === 1 && !heads[0]!.name && para.length <= 4 && top?.name && /^\p{Lu}/u.test(top.name) && fields) {
        drop(para.length);
        heads = [{ ...heads[0]!, name: top.name, info: [country2, heads[0]!.info, ...para.slice(1).map((l) => l.trim())].filter(Boolean).join('. ').slice(0, 300), weak: false, loose: said }];
      } else if (heads.some((h) => h.weak)) heads = [];   // in the middle of a message only a plain "Name, number" line starts a new person
    }
    if (!heads.length && !cur) before.push(line);
    if (!heads.length) { para.push(line); if (cur) cur.lines.push(cur.lines.some((l) => l.trim()) ? line : line.replace(/^\s*(?:message|msg|text)\s*:\s*/i, '')); continue; }
    // Not after an empty line, or with loose words after the number: it may be a contact named inside the message above.
    for (const h of heads) { cur = { ...h, lines: h.said ? [h.said] : [], late: said, unsure: Boolean(h.loose) || (said && para.length > 0) }; rows.push(cur); }
    para = [];
  }
  const named = rows.some((r) => r.name);
  const firstLine = (m: string) => (m.split('\n').find((l) => l.trim()) ?? '').toLowerCase().split(/[^\p{L}]+/u).slice(0, 8);
  const nameWords = (n: string) => n.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 2 && !/^(?:mrs?|miss|dr|the)$/.test(w));
  const out: (ListEntry & { also: string[]; unsure: boolean })[] = rows.map((r) => ({
    name: r.name, phone: r.phone, email: r.email, info: r.info, problem: r.problem, also: r.also, unsure: r.unsure,
    // A line with no name after somebody's message, in a list that has names: it may be the shop's own number in a sign off.
    note: !r.name && r.late && named && !r.note ? NO_NAME : r.note,
    message: plain(r.lines.join('\n')).slice(0, MAX_MESSAGE),
  }));
  // "Interested in: 3000W bundle, £1,299" under the person's line, then an empty line and "Hi Sam ...": the first is a detail, not words for the customer.
  for (const e of out) {
    const paras = e.message.split(/\n\s*\n/);
    while (paras.length > 1 && GREETING.test(paras[1]!) && paras[0]!.split('\n').every((l) => !GREETING.test(l) && l.length < 120 && (/^[\s\-*\u2022]*[\p{L} ]{2,20}:\**\s/u.test(l) || /[\u00A3$\u20AC]\s?\d/.test(l)))) {
      e.info = [e.info, paras.shift()!.replace(/\s*\n\s*/g, '. ').trim()].filter(Boolean).join('. ').slice(0, 300);
    }
    e.message = paras.join('\n\n').trim();
  }
  // Numbers first and one message under the last of them: that message is for everyone above it too. Not when it greets the last person by name.
  const withWords = out.filter((e) => e.message);
  const lastOne = out[out.length - 1];
  const called = lastOne ? nameWords(lastOne.name).filter((w) => firstLine(lastOne.message).includes(w)) : [];
  const personal = called.length > 0 && out.some((e) => e !== lastOne && !called.some((w) => nameWords(e.name).includes(w)));
  if (out.length > 1 && withWords.length === 1 && withWords[0] === lastOne && !personal) for (const e of out) e.message = lastOne!.message;
  // A row that may be a line of somebody's message stays unticked unless the words under it greet that person by name.
  // So does a named row after somebody's message whose own words do not start like a message to them ("He is in your area until 5").
  for (const [k, e] of out.entries()) {
    const greeted = nameWords(e.name).some((w) => firstLine(e.message).includes(w));
    if (!e.note && !greeted && (e.unsure || (rows[k]!.late && e.name && e.message && !GREETING.test(e.message)))) e.note = CHECK;
  }
  // The owner asking the agent about these people is not a list to send: "07700 900111 / who is this", three numbers and "which of these have replied".
  const texts = [...new Set(out.map((e) => e.message).filter(Boolean))];
  if ((texts.length === 1 && ownerTalk(texts[0]!)) || (!texts.length && ownerTalk(before.join('\n')))) return [];
  // The last line of defence: a person the lines above did not see is still inside the message of the one before, with
  // their email or number. That row starts unticked with a warning, so one customer's details never go to another unread.
  for (const e of out) if (strangers(e.message, [e.phone, e.email, ...e.also].filter((v): v is string => Boolean(v)).map((v) => v.toLowerCase()), own, country)) e.note = [e.note, WARN].filter(Boolean).join('. ');
  // The same person twice is messaged once.
  const seen = new Set<string>();
  return out.filter((e) => { const k = e.phone ?? e.email ?? `?${e.name}${seen.size}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, MAX_LIST)
    .map(({ also: _also, unsure: _unsure, ...e }) => e);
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
