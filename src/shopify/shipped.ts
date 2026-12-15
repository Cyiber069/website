// A thank you for each new order, and "your order has shipped": when Shopify shows a tracking number on an order, the customer gets it
// before they have to ask (owner, 2026-12-06). WhatsApp first. Email only when the order has no phone
// or the number is not on WhatsApp (the outbox makes that swap). Read only: nothing in Shopify changes.
import type { Env } from '../types';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, HOUR, MIN } from '../lib/time';
import { emptyTarget, enqueue } from '../pipeline/outbox';
import { adminGraphQL, hasApiCredentials } from './client';
import { DPD_UK, TRACK_PAGE } from './orders';
import { toE164 } from './phone';

export const SHIPPED_SUBJECT = 'Your ACX order has shipped';
const EVERY = 30 * MIN;
const MAX_PER_RUN = 10;

export interface ShippedOrder {
  name: string; createdAt?: string; email: string | null; phone: string | null; cancelledAt: string | null;
  shippingAddress?: { phone?: string | null; firstName?: string | null; countryCodeV2?: string | null } | null;
  fulfillments: { createdAt: string; trackingInfo: { number: string | null; url: string | null; company: string | null }[] }[];
}

const QUERY = `query($q: String!) { orders(first: 25, sortKey: UPDATED_AT, reverse: true, query: $q) { nodes {
  name createdAt email phone cancelledAt
  shippingAddress { phone firstName countryCodeV2 }
  fulfillments(first: 5) { createdAt trackingInfo(first: 3) { number url company } }
} } }`;

/** The message for an order, or null when no tracking number appeared since `since`. */
export function shippedMessage(o: ShippedOrder, since: number): string | null {
  if (o.cancelledAt) return null;
  const fresh = o.fulfillments.filter((f) => Date.parse(f.createdAt) >= since).flatMap((f) => f.trackingInfo).filter((t) => t.number);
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
  // The owner's own words (playbook, 2026-12-08).
  return `Hi${name ? ` ${name}` : ''}, thank you so much for ordering with ACX Ebikes, we really appreciate it! Your order ${o.name} is confirmed and our team is getting it ready.\n\nTo see where your order is at any time, head to our Track Your Order page and enter your order number and email: https://acxebikes.com/apps/parcelpanel\n\nIf you have any questions ${HERE[channel]}.`;
};
export const thanksForEmail = (text: string): string => text.replace(HERE.whatsapp, HERE.gmail);

/** Every 30 minutes: queue a message for each order that got tracking since the last look. True when it ran. */
export async function shippedTick(env: Env, now: number): Promise<boolean> {
  const db = env.DB;
  const last = await getState<number>(db, 'shipped_at', 0);
  if (now - last < EVERY) return false;
  const settings = await getSettings(db);
  if (!settings.agent.enabled || !(await hasApiCredentials(db))) return false;
  await setState(db, 'shipped_at', now);
  // The first run only marks the start: orders shipped before the feature existed are never messaged.
  if (!last) return false;
  const since = Math.max(last, now - DAY) - 5 * MIN;
  // The time goes in single quotes: Shopify answers an unquoted one with a server error (seen 2026-12-15), which stopped both messages.
  const res = await adminGraphQL<{ orders: { nodes: ShippedOrder[] } }>(env, QUERY, { q: `fulfillment_status:shipped updated_at:>='${new Date(since - HOUR).toISOString()}'` });
  let queued = 0;
  for (const o of res.orders?.nodes ?? []) {
    if (queued >= MAX_PER_RUN) break;
    const text = shippedMessage(o, since);
    if (!text) continue;
    const iso = o.shippingAddress?.countryCodeV2 ?? null;
    const phone = toE164(o.phone, iso, 'GB') ?? toE164(o.shippingAddress?.phone, iso, 'GB');
    const email = (o.email ?? '').trim().toLowerCase() || null;
    if (!phone && !email) continue;
    // The order's own key: a second look at the same order never sends twice.
    const id = await enqueue(db, {
      channel: phone ? 'whatsapp' : 'gmail', kind: 'new_chat', source: 'manual', ref_id: `shipped:${o.name}`, dedupe_key: `shipped:${o.name}`,
      target: emptyTarget({ phone, email, title: o.shippingAddress?.firstName ?? null, subject: SHIPPED_SUBJECT }), parts: [text], expires_at: now + DAY,
    });
    if (id) queued++;
  }
  // New orders since the last look get one thank you. Same rule: WhatsApp first, else email.
  const fresh = await adminGraphQL<{ orders: { nodes: ShippedOrder[] } }>(env, QUERY, { q: `created_at:>='${new Date(since).toISOString()}'` });
  for (const o of fresh.orders?.nodes ?? []) {
    if (queued >= MAX_PER_RUN) break;
    if (o.cancelledAt) continue;
    const iso = o.shippingAddress?.countryCodeV2 ?? null;
    const phone = toE164(o.phone, iso, 'GB') ?? toE164(o.shippingAddress?.phone, iso, 'GB');
    const email = (o.email ?? '').trim().toLowerCase() || null;
    if (!phone && !email) continue;
    const id = await enqueue(db, {
      channel: phone ? 'whatsapp' : 'gmail', kind: 'new_chat', source: 'manual', ref_id: `thanks:${o.name}`, dedupe_key: `thanks:${o.name}`,
      target: emptyTarget({ phone, email, title: o.shippingAddress?.firstName ?? null, subject: THANKS_SUBJECT }), parts: [thanksMessage(o, phone ? 'whatsapp' : 'gmail')], expires_at: now + DAY,
    });
    if (id) queued++;
  }
  return queued > 0;
}
