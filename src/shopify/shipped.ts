// A thank you for each new order, and "your order has shipped": when Shopify shows a tracking number on an order, the customer gets it
// before they have to ask (owner, 2026-12-06). WhatsApp first. Email only when the order has no phone
// or the number is not on WhatsApp (the outbox makes that swap). Read only: nothing in Shopify changes.
import type { Env } from '../types';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR, MIN } from '../lib/time';
import { all, clip } from '../lib/db';
import { logEvent } from '../lib/events';
import { emptyTarget, enqueue } from '../pipeline/outbox';
import { alertOwner } from '../pipeline/alerts';
import { adminGraphQL, hasApiCredentials } from './client';
import { DPD_UK, TRACK_PAGE } from './orders';
import { toE164 } from './phone';

export const SHIPPED_SUBJECT = 'Your ACX order has shipped';
const EVERY = 30 * MIN;
const MAX_PER_RUN = 10;
/** How far back a look reaches after Shopify could not be read: the owner needs time to notice and fix it, and the buyers are still thanked. */
const LOOK_BACK = 3 * DAY;

export interface ShippedOrder {
  name: string; createdAt?: string; email: string | null; phone: string | null; cancelledAt: string | null;
  shippingAddress?: { phone?: string | null; firstName?: string | null; countryCodeV2?: string | null } | null;
  fulfillments: { createdAt: string; updatedAt?: string | null; displayStatus?: string | null; trackingInfo: { number: string | null; url: string | null; company: string | null }[] }[];
}

const QUERY = `query($q: String!) { orders(first: 25, sortKey: UPDATED_AT, reverse: true, query: $q) { nodes {
  name createdAt email phone cancelledAt
  shippingAddress { phone firstName countryCodeV2 }
  fulfillments(first: 5) { createdAt updatedAt displayStatus trackingInfo(first: 3) { number url company } }
} } }`;

/**
 * The parcels of an order that got a tracking number since `since`. A number added to a parcel after it was marked
 * sent counts too (the parcel changed since, is under two weeks old and is not delivered): that one used to get no message.
 */
export function freshTracking(o: ShippedOrder, since: number): ShippedOrder['fulfillments'][number]['trackingInfo'] {
  if (o.cancelledAt) return [];
  const late = (f: ShippedOrder['fulfillments'][number]) => Boolean(f.updatedAt) && Date.parse(f.updatedAt!) >= since && Date.parse(f.createdAt) >= since - 14 * DAY && f.displayStatus !== 'DELIVERED';
  return o.fulfillments.filter((f) => Date.parse(f.createdAt) >= since || late(f)).flatMap((f) => f.trackingInfo).filter((t) => t.number);
}

/** The message for an order, or null when no tracking number appeared since `since`. */
export function shippedMessage(o: ShippedOrder, since: number): string | null {
  const fresh = freshTracking(o, since);
  if (!fresh.length) return null;
  const uk = o.shippingAddress?.countryCodeV2 === 'GB';
  const lines = fresh.map((t) => `Tracking number: ${t.number}${t.company ? ` with ${t.company}` : uk ? ' with DPD' : ''}\n${t.url || (uk ? DPD_UK : TRACK_PAGE)}`);
  const name = (o.shippingAddress?.firstName ?? '').trim();
  return `Hi${name ? ` ${name}` : ''}, good news. Your ACX order ${o.name} has shipped.\n\n${lines.join('\n\n')}\n\nYou can also track it here: ${TRACK_PAGE}\nIt can take a day for the tracking to update.`;
}

export const THANKS_SUBJECT = 'Thank you for your ACX order';
const HERE = { whatsapp: 'you can message us right here on WhatsApp', gmail: 'just reply to this email' };
/** The thank you for a new order (owner, 2026-12-06). The email swap in the outbox relies on the WhatsApp wording. */
export const thanksMessage = (o: ShippedOrder, channel: 'whatsapp' | 'gmail'): string => {
  const name = (o.shippingAddress?.firstName ?? '').trim();
  // The owner's own words (playbook, 2026-12-08). The review ask is theirs too (2026-12-18): only if the customer is comfortable.
  return `Hi${name ? ` ${name}` : ''}, thank you so much for ordering with ACX Ebikes, we really appreciate it! Your order ${o.name} is confirmed and our team is getting it ready.\n\nTo see where your order is at any time, head to our Track Your Order page and enter your order number and email: https://acxebikes.com/apps/parcelpanel\n\nOne small favour, only if you're comfortable. When your kit arrives we'd love a quick unboxing or review video, or even just a few pictures. You can send them in a reply to this message. No pressure at all.\n\nIf you have any questions ${HERE[channel]}.`;
};
export const thanksForEmail = (text: string): string => text.replace(HERE.whatsapp, HERE.gmail);

const contactOf = (o: ShippedOrder) => {
  const iso = o.shippingAddress?.countryCodeV2 ?? null;
  return { phone: toE164(o.phone, iso, 'GB') ?? toE164(o.shippingAddress?.phone, iso, 'GB'), email: (o.email ?? '').trim().toLowerCase() || null };
};

/** Every 30 minutes: queue a message for each new order and each order that got tracking since the last look. True when it ran. */
export async function shippedTick(env: Env, now: number): Promise<boolean> {
  const db = env.DB;
  const last = await getState<number>(db, 'shipped_at', 0);
  if (now - last < EVERY) return false;
  const settings = await getSettings(db);
  if (!settings.agent.enabled || !(await hasApiCredentials(db))) return false;
  await setState(db, 'shipped_at', now);
  // The first run only marks the start: orders from before the feature existed are never messaged.
  if (!last) { await setState(db, 'shipped_ok', now); return false; }
  // Look back to the last look Shopify answered, not the last try, so a look that failed loses no order (three days at most).
  const lastOk = await getState<number>(db, 'shipped_ok', 0);
  const since = Math.max(lastOk, now - LOOK_BACK) - 5 * MIN;
  let shipped: ShippedOrder[]; let fresh: ShippedOrder[];
  try {
    // The time goes in single quotes: Shopify ignores the time of day on an unquoted one.
    shipped = (await adminGraphQL<{ orders: { nodes: ShippedOrder[] } }>(env, QUERY, { q: `fulfillment_status:shipped updated_at:>='${new Date(since - HOUR).toISOString()}'` })).orders?.nodes ?? [];
    fresh = (await adminGraphQL<{ orders: { nodes: ShippedOrder[] } }>(env, QUERY, { q: `created_at:>='${new Date(since).toISOString()}'` })).orders?.nodes ?? [];
  } catch (err) {
    const why = clip(err instanceof Error ? err.message : String(err), 600);
    await logEvent(db, { level: 'warn', type: 'order_messages', message: `Could not read new orders from Shopify, so no thank you or shipped message went out this time. Trying again in 30 minutes. ${why}` });
    // Two hours of this is not a blip: the owner is told once a day, on their phone, with the fix. (It once failed for
    // every order for days and nobody knew, because a look with no new order in it still "worked".)
    if (now - lastOk > 2 * HOUR && now - (await getState<number>(db, 'shipped_alert_at', 0)) > DAY
      && (await alertOwner(env, settings, { kind: 'stuck', title: 'Thank you messages are not going out', body: `Shopify will not let the agent read your orders, so buyers get no thank you or shipped message and the agent cannot look an order up. ${why}`, path: '/#/connections' }))) await setState(db, 'shipped_alert_at', now);
    return true;
  }
  // The messages to send: shipped first, then one thank you per new order. WhatsApp first, else email.
  // A shipped message is known by its first tracking number, so a parcel that only changes state later is not sent
  // again and a second parcel still gets its own. `old` is the name these had before, checked so none repeats.
  const jobs: { ref: string; old?: string; o: ShippedOrder; subject: string; text: (channel: 'whatsapp' | 'gmail') => string }[] = [];
  for (const o of shipped) { const text = shippedMessage(o, since); if (text) jobs.push({ ref: `shipped:${o.name}:${freshTracking(o, since)[0]!.number}`, old: `shipped:${o.name}`, o, subject: SHIPPED_SUBJECT, text: () => text }); }
  for (const o of fresh) if (!o.cancelledAt) jobs.push({ ref: `thanks:${o.name}`, o, subject: THANKS_SUBJECT, text: (channel) => thanksMessage(o, channel) });
  // An order that ever had its message queued is done, sent or not: a longer look back never sends twice or retries a dead number.
  const refs = jobs.flatMap((j) => (j.old ? [j.ref, j.old] : [j.ref]));
  const done = new Set(jobs.length ? (await all<{ ref_id: string }>(db, `SELECT ref_id FROM outbox WHERE source = 'manual' AND created_at > ? AND ref_id IN (${refs.map(() => '?').join(',')})`, now - 30 * DAY, ...refs)).map((r) => r.ref_id) : []);
  const sent: string[] = [];
  const blank: string[] = [];
  let left = false;
  for (const j of jobs) {
    if (done.has(j.ref) || (j.old && done.has(j.old))) continue;
    const { phone, email } = contactOf(j.o);
    if (!phone && !email) { blank.push(j.o.name); continue; }
    if (sent.length >= MAX_PER_RUN) { left = true; break; }
    const channel = phone ? 'whatsapp' : 'gmail';
    const id = await enqueue(db, {
      channel, kind: 'new_chat', source: 'manual', ref_id: j.ref, dedupe_key: j.ref,
      target: emptyTarget({ phone, email, title: j.o.shippingAddress?.firstName ?? null, subject: j.subject }), parts: [j.text(channel)], expires_at: now + DAY,
      // New chats two minutes apart, like a send list: a burst of first messages is what gets a number banned.
      not_before: now + (channel === 'whatsapp' ? sent.length * 2 * MIN : 0),
    });
    if (id) sent.push(`${j.ref.startsWith('thanks') ? 'thank you' : 'shipped'} ${j.o.name}`);
  }
  // More than one run can send: the next look starts from the same place and picks up the rest.
  if (!left) await setState(db, 'shipped_ok', now);
  if (sent.length) await logEvent(db, { level: 'info', type: 'order_messages', message: `Order messages queued: ${sent.join(', ')}` });
  // Shopify hides phone and email when the app may not read customer details: say so, as nothing can go out.
  if (blank.length) await logEvent(db, { level: 'warn', type: 'order_messages', message: `Shopify gave no phone or email for order ${[...new Set(blank)].slice(0, 5).join(', ')}, so no message went out. Check the Shopify app can read customer details.` });
  return true;
}
