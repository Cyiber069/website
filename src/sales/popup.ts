// Website popup leads (owner, 2026-12-20). A visitor leaves their number on the "£30 unlock" popup and
// Shopify emails it to the store inbox as a contact form message. The laptop reads that email like any
// other (the Gmail pack allows mailer@shopify.com) and the numbers are kept here. The people who ticked
// "Text or WhatsApp me deals too" get one opener on WhatsApp 15 minutes after they left the number, and
// one check up 14 days later when they never wrote back. The popup promises "We only message you if you
// tick the box", so nobody else is messaged.
import type { Env } from '../types';
import { all, run, stmt } from '../lib/db';
import { logEvent } from '../lib/events';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR, MIN } from '../lib/time';
import { alertOwner } from '../pipeline/alerts';
import { emptyTarget, enqueueStatements } from '../pipeline/outbox';
import { toE164 } from '../shopify/phone';

export const SHOPIFY_MAILER = 'mailer@shopify.com';
/** The opener goes out this long after the number was left (owner, 2026-12-20). */
const OPENER_DELAY = 15 * MIN;
/** A number we first see later than this (the laptop was off) waits for the evening run, so nobody is messaged in the night. */
const FRESH_FOR = HOUR;
/** The evening run: 8pm in South Africa, which has no clock change. It sends what the day missed and the check ups. */
const SEND_HOUR_UTC = 18;
/** A run that could not start at 8pm (agent off, cron late) may still start for this long. */
const START_WINDOW_HOURS = 3;
/** New chats with strangers are what gets a WhatsApp number banned: few a day, spread out. */
const DAILY_CAP = 20;
const GAP_SECONDS: [number, number] = [90, 240];
/** A number older than this has gone cold (the laptop was off for days): it is left alone. */
const MAX_AGE = 3 * DAY;
/** No answer to the opener: one check up after this long, then nothing more, ever (owner, 2026-12-20). */
const CHECKUP_AFTER = 14 * DAY;
const CHECKUPS_PER_DAY = 5;
export const CHECKUP_TEXT = "Hi, it's ACX Ebikes again 👋 Just checking in. Did you find the kit you were after, or is there anything I can help with? Reply stop and we won't message you again.";

export interface PopupLead { phone: string | null; raw: string; country: string | null; lookingAt: string | null; consent: boolean }

const LABELS = ['Country Code', 'Email', 'Name', 'Body', 'Phone', 'Customer Country', 'Looking At', 'Whats ?App Offers'];
const LABEL_RX = new RegExp(`(${LABELS.join('|')}):`, 'gi');

/** The lead inside one Shopify contact form email, or null when the email is not from the popup. Line breaks do not matter. */
export function parsePopupLead(body: string): PopupLead | null {
  const pieces = body.split(LABEL_RX);
  const field: Record<string, string> = {};
  for (let i = 1; i + 1 < pieces.length; i += 2) field[pieces[i]!.toLowerCase().replace(/\s+/g, '')] = pieces[i + 1]!.trim();
  if (!/unlock popup/i.test(field.name ?? '')) return null;
  const raw = (field.phone ?? '').split('\n')[0]!.trim();
  const iso = /^[A-Za-z]{2}$/.test(field.countrycode ?? '') ? field.countrycode!.toUpperCase() : null;
  return { phone: toE164(raw, iso, 'GB'), raw, country: iso, lookingAt: (field.lookingat ?? '').split('\n')[0]!.trim().slice(0, 60) || null, consent: /^yes\b/i.test(field.whatsappoffers ?? '') };
}

/**
 * Keep the popup numbers of one email thread. One row per number, so the same number is never messaged
 * twice however often it is left: a later tick of the box counts, a number already messaged stays messaged.
 * The time kept is when the email was sent (when they left the number), which is what the 15 minutes count from.
 */
export async function savePopupLeads(db: D1Database, mails: { body: string; ts: number | null }[], now: number): Promise<number> {
  let saved = 0;
  for (const mail of mails) {
    const lead = parsePopupLead(mail.body);
    if (!lead?.phone) continue;
    await run(
      db,
      `INSERT INTO popup_leads (phone, country, looking_at, consent, received_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(phone) DO UPDATE SET consent = MAX(consent, excluded.consent), looking_at = COALESCE(excluded.looking_at, looking_at)`,
      lead.phone, lead.country, lead.lookingAt, lead.consent ? 1 : 0, mail.ts && mail.ts < now ? mail.ts : now,
    );
    saved++;
  }
  return saved;
}

const LOOKED_AT: Record<string, string> = { bundles: 'our bundles', batteries: 'our batteries', kits: 'our kits' };
/** The opener (owner, 2026-12-20): says who we are, why we are writing and what they get, then one offer of help. */
export function popupOpener(lookingAt: string | null): string {
  const what = LOOKED_AT[(lookingAt ?? '').toLowerCase()];
  return `Good day, this is ACX Ebikes 👋 We noticed you were on our website${what ? ` looking at ${what}` : ''} and you left your number for the £30 off code. The code is ACX27 and it works at checkout on kits, bundles and batteries. Tell me what bike you have and I'll check which kit fits it. Any questions I can help with?`;
}

/** What the agent is told when one of them writes back (src/pipeline/outbox.ts stores it on the chat). */
export const popupNote = (lookingAt: string | null): string =>
  `We messaged this customer first: they left their number on the website's £30 off popup and ticked the box for WhatsApp offers${lookingAt ? ` (they were looking at: ${lookingAt})` : ''}. The popup already showed them the code ACX27. They have not ordered as far as we know. The owner rules on website popup leads say how to handle this chat.`;

const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);

/** Called every minute by cron. Queues the opener for numbers left 15 minutes ago, and once each evening what the day missed. True when it did something. */
export async function popupTick(env: Env, now: number): Promise<boolean> {
  const db = env.DB;
  const hour = new Date(now).getUTCHours();
  const date = new Date(now).toISOString().slice(0, 10);
  const evening = hour >= SEND_HOUR_UTC && hour < SEND_HOUR_UTC + START_WINDOW_HOURS && (await getState<string>(db, 'popup_run_date', '')) !== date;
  const due = (from: number, limit: number) => all<{ phone: string; looking_at: string | null }>(
    db, `SELECT phone, looking_at FROM popup_leads WHERE status = 'new' AND consent = 1 AND received_at > ? AND received_at <= ? ORDER BY received_at ASC LIMIT ?`, from, now - OPENER_DELAY, limit,
  );
  let leads = evening ? [] : await due(now - FRESH_FOR, DAILY_CAP);
  if (!evening && !leads.length) return false;
  const settings = await getSettings(db);
  // Switched off: nothing goes out. A fresh number then waits for the evening run, which may still start later in its window.
  if (!settings.agent.enabled || settings.channels.whatsapp.mode === 'off') return false;
  const sentToday = (await all<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM popup_leads WHERE queued_at >= ?', Date.parse(date)))[0]?.n ?? 0;
  const checkups: string[] = [];
  if (evening) {
    await setState(db, 'popup_run_date', date);
    // An opener that never went out (the laptop was off) is tried again this evening, while the number is still fresh.
    await run(db, `UPDATE popup_leads SET status = 'new' WHERE status = 'queued' AND phone IN (SELECT substr(ref_id, 6) FROM outbox WHERE ref_id LIKE 'lead:%' AND status = 'expired')`);
    leads = await due(now - MAX_AGE, DAILY_CAP);
    // shortcut: "never wrote back" is read from the chat the opener made, upgrade if leads start answering from another number.
    checkups.push(...(await all<{ phone: string }>(
      db,
      `SELECT l.phone FROM popup_leads l JOIN outbox o ON o.ref_id = 'lead:' || l.phone AND o.status = 'sent'
         JOIN conversations cv ON cv.id = o.conversation_id JOIN contacts ct ON ct.id = cv.contact_id
       WHERE l.status = 'queued' AND l.queued_at < ? AND cv.last_inbound_at IS NULL AND cv.bought_at IS NULL AND ct.opted_out = 0 LIMIT ?`,
      now - CHECKUP_AFTER, CHECKUPS_PER_DAY,
    )).map((l) => l.phone));
  }
  leads = leads.slice(0, Math.max(0, DAILY_CAP - sentToday));
  if (!leads.length && !checkups.length) {
    if (evening) await logEvent(db, { type: 'popup_leads', channel: 'whatsapp', message: 'Website popup: nobody left to message this evening.' });
    return evening;
  }
  // Someone we already have a WhatsApp chat with is left to that chat, and someone who asked us to stop is never messaged.
  const known = new Set(!leads.length ? [] : (await all<{ phone: string | null; external_id: string }>(
    db, `SELECT phone, external_id FROM contacts WHERE channel = 'whatsapp' AND (phone IN (${leads.map(() => '?').join(',')}) OR external_id IN (${leads.map(() => '?').join(',')}))`,
    ...leads.map((l) => l.phone), ...leads.map((l) => `${l.phone.slice(1)}@c.us`),
  )).flatMap((c) => [c.phone ?? '', `+${c.external_id.replace(/\D/g, '')}`]));

  // One batch for the whole run: the free plan allows 50 queries per cron run.
  const statements: D1PreparedStatement[] = [];
  let notBefore = now;
  let queued = 0;
  for (const lead of leads) {
    if (known.has(lead.phone)) {
      statements.push(stmt(db, `UPDATE popup_leads SET status = 'skipped', skip_reason = 'already_chatting' WHERE phone = ?`, lead.phone));
      continue;
    }
    const ref = `lead:${lead.phone}`;
    // Australia and New Zealand are asleep at 18:00 UTC (5am in Sydney): theirs goes out four hours later.
    const late = evening && /^\+6[14]/.test(lead.phone) ? 4 * HOUR : 0;
    statements.push(...enqueueStatements(db, {
      channel: 'whatsapp', kind: 'new_chat', source: 'manual', ref_id: ref, dedupe_key: ref,
      target: emptyTarget({ phone: lead.phone }), parts: [popupOpener(lead.looking_at)], not_before: notBefore + late, expires_at: now + late + (evening ? 4 * HOUR : HOUR),
      pacing: { delay_ms: Math.round(randomBetween(2000, 7000)), typing_cps: settings.pacing.typing_cps },
    }).statements, stmt(db, `UPDATE popup_leads SET status = 'queued', queued_at = ? WHERE phone = ?`, now, lead.phone));
    queued++;
    notBefore += Math.round(randomBetween(...GAP_SECONDS) * 1000);
  }
  // The one check up, same chat. The lead is marked so it can never get another.
  for (const phone of checkups) {
    statements.push(...enqueueStatements(db, {
      channel: 'whatsapp', kind: 'new_chat', source: 'manual', ref_id: `checkup:${phone}`, dedupe_key: `checkup:${phone}`,
      target: emptyTarget({ phone }), parts: [CHECKUP_TEXT], not_before: notBefore, expires_at: now + 4 * HOUR,
      pacing: { delay_ms: Math.round(randomBetween(2000, 7000)), typing_cps: settings.pacing.typing_cps },
    }).statements, stmt(db, `UPDATE popup_leads SET status = 'checked' WHERE phone = ?`, phone));
    notBefore += Math.round(randomBetween(...GAP_SECONDS) * 1000);
  }
  await db.batch(statements);
  const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;
  const line = [queued ? `messaging ${people(queued)} who just left their number` : '', checkups.length ? `checking in with ${people(checkups.length)} who never answered` : ''].filter(Boolean).join(' and ');
  if (!line) return true;
  await logEvent(db, { level: 'good', type: 'popup_leads', channel: 'whatsapp', message: `Website popup: ${line}.` });
  await alertOwner(env, settings, { kind: 'recovery', title: 'Website popup', body: `Website popup: ${line} on WhatsApp.`, path: '/#/live' });
  return true;
}
