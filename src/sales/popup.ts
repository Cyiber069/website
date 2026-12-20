// Website popup leads (owner, 2026-12-20). A visitor leaves their number on the "£30 unlock" popup and
// Shopify emails it to the store inbox as a contact form message. The laptop reads that email like any
// other (the Gmail pack allows mailer@shopify.com), the numbers are kept here, and every day at 8pm
// South African time the people who ticked "Text or WhatsApp me deals too" get one short opener on
// WhatsApp. The popup promises "We only message you if you tick the box", so nobody else is messaged.
import type { Env } from '../types';
import { all, run, stmt } from '../lib/db';
import { logEvent } from '../lib/events';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR } from '../lib/time';
import { alertOwner } from '../pipeline/alerts';
import { emptyTarget, enqueueStatements } from '../pipeline/outbox';
import { toE164 } from '../shopify/phone';

export const SHOPIFY_MAILER = 'mailer@shopify.com';
/** 8pm in South Africa, which has no clock change. */
const SEND_HOUR_UTC = 18;
/** A run that could not start at 8pm (agent off, cron late) may still start for this long. */
const START_WINDOW_HOURS = 3;
/** New chats with strangers are what gets a WhatsApp number banned: few a day, spread out. */
const DAILY_CAP = 20;
const GAP_SECONDS: [number, number] = [90, 240];
/** A number older than this has gone cold (the laptop was off for days): it is left alone. */
const MAX_AGE = 3 * DAY;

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

/** Keep the popup numbers of one email thread. One row per number: a later tick of the box counts, a number already messaged stays messaged. */
export async function savePopupLeads(db: D1Database, bodies: string[], now: number): Promise<number> {
  let saved = 0;
  for (const body of bodies) {
    const lead = parsePopupLead(body);
    if (!lead?.phone) continue;
    await run(
      db,
      `INSERT INTO popup_leads (phone, country, looking_at, consent, received_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(phone) DO UPDATE SET consent = MAX(consent, excluded.consent), looking_at = COALESCE(excluded.looking_at, looking_at)`,
      lead.phone, lead.country, lead.lookingAt, lead.consent ? 1 : 0, now,
    );
    saved++;
  }
  return saved;
}

const LOOKED_AT: Record<string, string> = { bundles: 'our bundles', batteries: 'our batteries', kits: 'our kits' };
/** The opener, in the owner's words: short, no pitch, one question. */
export function popupOpener(lookingAt: string | null): string {
  const what = LOOKED_AT[(lookingAt ?? '').toLowerCase()];
  return `Hey, it's ACX Ebikes 👋 We saw you were on our website${what ? ` looking at ${what}` : ''}. Any questions I can help with?`;
}

/** What the agent is told when one of them writes back (src/pipeline/outbox.ts stores it on the chat). */
export const popupNote = (lookingAt: string | null): string =>
  `We messaged this customer first: they left their number on the website's £30 off popup and ticked the box for WhatsApp offers${lookingAt ? ` (they were looking at: ${lookingAt})` : ''}. The popup already showed them the code ACX27. They have not ordered as far as we know. The owner rules on website popup leads say how to handle this chat.`;

const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);

/** Called every minute by cron. Starts the day's run at 8pm South African time. True when it ran. */
export async function popupTick(env: Env, now: number): Promise<boolean> {
  const db = env.DB;
  const hour = new Date(now).getUTCHours();
  if (hour < SEND_HOUR_UTC || hour >= SEND_HOUR_UTC + START_WINDOW_HOURS) return false;
  const date = new Date(now).toISOString().slice(0, 10);
  if ((await getState<string>(db, 'popup_run_date', '')) === date) return false;
  const settings = await getSettings(db);
  // Switched off: nothing goes out, and the run may still start later in the window.
  if (!settings.agent.enabled || settings.channels.whatsapp.mode === 'off') return false;
  await setState(db, 'popup_run_date', date);

  // An opener that never went out (the laptop was off that evening) is tried again today, while the number is still fresh.
  await run(db, `UPDATE popup_leads SET status = 'new' WHERE status = 'queued' AND phone IN (SELECT substr(ref_id, 6) FROM outbox WHERE ref_id LIKE 'lead:%' AND status = 'expired')`);
  const leads = await all<{ phone: string; looking_at: string | null }>(
    db, `SELECT phone, looking_at FROM popup_leads WHERE status = 'new' AND consent = 1 AND received_at > ? ORDER BY received_at ASC LIMIT ?`, now - MAX_AGE, DAILY_CAP,
  );
  if (!leads.length) {
    await logEvent(db, { type: 'popup_leads', channel: 'whatsapp', message: 'Website popup: no new numbers to message today.' });
    return true;
  }
  // Someone we already have a WhatsApp chat with is left to that chat, and someone who asked us to stop is never messaged.
  const known = new Set((await all<{ phone: string | null; external_id: string }>(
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
    const late = /^\+6[14]/.test(lead.phone) ? 4 * HOUR : 0;
    statements.push(...enqueueStatements(db, {
      channel: 'whatsapp', kind: 'new_chat', source: 'manual', ref_id: ref, dedupe_key: ref,
      target: emptyTarget({ phone: lead.phone }), parts: [popupOpener(lead.looking_at)], not_before: notBefore + late, expires_at: now + late + 4 * HOUR,
      pacing: { delay_ms: Math.round(randomBetween(2000, 7000)), typing_cps: settings.pacing.typing_cps },
    }).statements, stmt(db, `UPDATE popup_leads SET status = 'queued', queued_at = ? WHERE phone = ?`, now, lead.phone));
    queued++;
    notBefore += Math.round(randomBetween(...GAP_SECONDS) * 1000);
  }
  await db.batch(statements);
  const line = queued
    ? `Website popup: messaging ${queued} ${queued === 1 ? 'person' : 'people'} on WhatsApp over the next ${Math.max(1, Math.ceil((notBefore - now) / 60_000))} minutes.`
    : 'Website popup: no new numbers to message today.';
  await logEvent(db, { level: queued ? 'good' : 'info', type: 'popup_leads', channel: 'whatsapp', message: line });
  if (queued) await alertOwner(env, settings, { kind: 'recovery', title: 'Website popup', body: line, path: '/#/live' });
  return true;
}
