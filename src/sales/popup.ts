// Website popup leads (owner, 2026-12-20). A visitor leaves their number on the "£30 unlock" popup and
// Shopify emails it to the store inbox as a contact form message. The laptop reads that email like any
// other (the Gmail pack allows mailer@shopify.com) and the numbers are kept here, so ACX Details can list
// them. The owner sends the first WhatsApp message by hand (same day, later: "I'll do that manually"), so
// no opener goes out from here any more. What is left to send is the one check up 14 days later for the
// numbers the agent itself messaged before that change and that never wrote back.
import type { Env } from '../types';
import { all, run, stmt } from '../lib/db';
import { logEvent } from '../lib/events';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR } from '../lib/time';
import { alertOwner } from '../pipeline/alerts';
import { emptyTarget, enqueueStatements } from '../pipeline/outbox';
import { toE164 } from '../shopify/phone';

export const SHOPIFY_MAILER = 'mailer@shopify.com';
/** The evening run: 8pm in South Africa, which has no clock change. */
const SEND_HOUR_UTC = 18;
/** A run that could not start at 8pm (agent off, cron late) may still start for this long. */
const START_WINDOW_HOURS = 3;
const GAP_SECONDS: [number, number] = [90, 240];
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
 * The time kept is when the email was sent (when they left the number).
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

const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);

/** Called every minute by cron. Once each evening: the one check up for the numbers the agent messaged 14 days ago that never wrote back. True when it queued something. */
export async function popupTick(env: Env, now: number): Promise<boolean> {
  const db = env.DB;
  const hour = new Date(now).getUTCHours();
  const date = new Date(now).toISOString().slice(0, 10);
  if (hour < SEND_HOUR_UTC || hour >= SEND_HOUR_UTC + START_WINDOW_HOURS || (await getState<string>(db, 'popup_run_date', '')) === date) return false;
  const settings = await getSettings(db);
  // Switched off: nothing goes out. The run may still start later in its window.
  if (!settings.agent.enabled || settings.channels.whatsapp.mode === 'off') return false;
  await setState(db, 'popup_run_date', date);
  // shortcut: "never wrote back" is read from the chat the opener made, upgrade if leads start answering from another number.
  const checkups = (await all<{ phone: string }>(
    db,
    `SELECT l.phone FROM popup_leads l JOIN outbox o ON o.ref_id = 'lead:' || l.phone AND o.status = 'sent'
       JOIN conversations cv ON cv.id = o.conversation_id JOIN contacts ct ON ct.id = cv.contact_id
     WHERE l.status = 'queued' AND l.queued_at < ? AND cv.last_inbound_at IS NULL AND cv.bought_at IS NULL AND ct.opted_out = 0 LIMIT ?`,
    now - CHECKUP_AFTER, CHECKUPS_PER_DAY,
  )).map((l) => l.phone);
  if (!checkups.length) return false; // nothing queued: the rest of this minute's cron work still runs
  // One batch for the whole run: the free plan allows 50 queries per cron run. The lead is marked so it can never get another.
  const statements: D1PreparedStatement[] = [];
  let notBefore = now;
  for (const phone of checkups) {
    statements.push(...enqueueStatements(db, {
      channel: 'whatsapp', kind: 'new_chat', source: 'manual', ref_id: `checkup:${phone}`, dedupe_key: `checkup:${phone}`,
      target: emptyTarget({ phone }), parts: [CHECKUP_TEXT], not_before: notBefore, expires_at: now + 4 * HOUR,
      pacing: { delay_ms: Math.round(randomBetween(2000, 7000)), typing_cps: settings.pacing.typing_cps },
    }).statements, stmt(db, `UPDATE popup_leads SET status = 'checked' WHERE phone = ?`, phone));
    notBefore += Math.round(randomBetween(...GAP_SECONDS) * 1000);
  }
  await db.batch(statements);
  const line = `checking in with ${checkups.length} ${checkups.length === 1 ? 'person' : 'people'} who never answered`;
  await logEvent(db, { level: 'good', type: 'popup_leads', channel: 'whatsapp', message: `Website popup: ${line}.` });
  await alertOwner(env, settings, { kind: 'recovery', title: 'Website popup', body: `Website popup: ${line} on WhatsApp.`, path: '/#/live' });
  return true;
}
