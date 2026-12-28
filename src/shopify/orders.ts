// "Where is my order?": the agent looks the customer's orders up in Shopify itself (owner rule, 2026-11-23).
// Orders are matched by the customer's own phone number or email, or by the order number they give in
// the chat (owner, 2026-12-05). The brain gets a note with what Shopify shows and what the owner's rules
// say to do with it. Nothing found, or any error, means the owner handles it. Read only: this file never
// writes to Shopify.
import type { Env } from '../types';
import { adminGraphQL } from './client';
import { toE164 } from './phone';

const DAY = 86_400_000;
export const TRACK_PAGE = 'https://acxebikes.com/apps/parcelpanel';
/** UK orders go with DPD (owner, 2026-12-05). */
export const DPD_UK = 'https://www.dpd.co.uk';

/** The order number a customer typed: "order 1052", "order number #1052", "#1052". */
export const orderNumberIn = (text: string): string | null =>
  /(?:\border\s*(?:number|num|no\.?|id)?\s*(?:is\s*)?[:#]?\s*|#)(\d{4,6})\b/i.exec(text)?.[1] ?? null;

/** Does the customer's latest message ask about an order they already placed? */
const ASKS = /\b(where(?:'?s| is| are)? (?:my|the) (?:order|kit|bundle|parcel|package|battery|delivery)|track(?:ing)?(?: number| info| link)?\b|has (?:my|it) (?:been )?(?:shipped|dispatched|sent|posted)|(?:shipped|dispatched|sent|posted) (?:it|my order|yet)|when (?:will|is) (?:my|it|the) .{0,30}(?:arrive|come|deliver|ship|here)|order (?:status|update)|not (?:arrived|received|come)|still (?:waiting|not here|hasn'?t)|any (?:update|news) on (?:my|the) order|(?:ship|send|deliver|get) (?:it |this |my order )?(?:any )?(?:faster|quicker|sooner)|speed (?:it|this|my order) up|i (?:ordered|bought|paid)\b)/i;
export const asksAboutOrder = (text: string): boolean => ASKS.test(text.replace(/[’‘]/g, "'"));

export interface OrderNode {
  name: string; createdAt: string; cancelledAt: string | null; email: string | null; phone: string | null;
  displayFulfillmentStatus: string;
  shippingAddress?: { countryCodeV2: string | null; phone?: string | null; firstName?: string | null } | null;
  shippingLine?: { title: string | null } | null;
  lineItems: { nodes: { title: string; variantTitle: string | null }[] };
  fulfillments: { createdAt: string; displayStatus: string | null; trackingInfo: { number: string | null; url: string | null; company: string | null }[] }[];
  // The money, read only for the owner (OWNER_QUERY).
  displayFinancialStatus?: string | null; totalPriceSet?: Money | null;
  refunds?: { createdAt: string; note: string | null; totalRefundedSet?: Money | null }[];
  transactions?: { kind: string; status: string; createdAt: string; amountSet?: Money | null }[];
}
interface Money { shopMoney?: { amount: string; currencyCode: string } | null }

const QUERY = `query($q: String!) { orders(first: 3, sortKey: CREATED_AT, reverse: true, query: $q) { nodes {
  name createdAt cancelledAt email phone displayFulfillmentStatus
  shippingAddress { countryCodeV2 phone firstName }
  shippingLine { title }
  lineItems(first: 5) { nodes { title variantTitle } }
  fulfillments(first: 5) { createdAt displayStatus trackingInfo(first: 3) { number url company } }
} } }`;

const digits = (s: string | null | undefined) => String(s ?? '').replace(/\D/g, '');

/** Is this order the customer's own? Most buyers leave their phone only in the delivery address, so that counts too. */
export const ownsOrder = (o: Pick<OrderNode, 'email' | 'phone' | 'shippingAddress'>, email: string, phone: string): boolean =>
  Boolean(email && (o.email ?? '').toLowerCase() === email)
  || (phone.length >= 9 && [o.phone, o.shippingAddress?.phone].some((p) => digits(p).slice(-9) === phone.slice(-9)));

/** UK stock: the 1500W, 2000W and 3000W on 27.5 or 29 inch wheels (live checkout, 2026-12-23). */
export function ukStock(o: Pick<OrderNode, 'lineItems'>): boolean {
  const main = o.lineItems.nodes.filter((l) => /\b\d{3,4}\s?w\b/i.test(l.title));
  return main.length > 0 && main.every((l) => /\b(1500|2000|3000)\s?w\b/i.test(l.title) && /\b(27\.5|29)\b/.test(l.variantTitle ?? ''));
}

/** Working days (Monday to Friday) from one time to another. */
export function workingDaysBetween(from: number, to: number): number {
  let n = 0;
  for (let t = from + DAY; t <= to; t += DAY) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) n++; }
  return n;
}

/** What the brain is told about one order, with the owner's rule for it already applied. */
/**
 * How long this order should take. Abroad and in Northern Ireland it is the time written on the delivery option they
 * paid for ("FREE EU Express (2-4 weeks)"); without one there is no time to promise and 21 days counts as late.
 */
export function deliveryWindow(o: OrderNode, placed: number, now: number): { window: string; inside: boolean } {
  const title = o.shippingLine?.title ?? '';
  const mainland = (o.shippingAddress?.countryCodeV2 ?? 'GB') === 'GB' && !/northern ireland/i.test(title.replace(/only.*$/i, ''));
  if (mainland) {
    return ukStock(o)
      ? { window: '3 to 5 working days from UK stock', inside: workingDaysBetween(placed, now) <= 5 }
      : { window: '7 to 10 days from our factory', inside: now - placed <= 10 * DAY };
  }
  const t = /(\d+)(?:\s*(?:to|-|–)\s*(\d+))?\s*(?:working |business )?(day|week)s?/i.exec(title);
  if (!t) return { window: 'the delivery option they chose at checkout, no time is written on this order so name none', inside: now - placed <= 21 * DAY };
  const last = Number(t[2] ?? t[1]) * (/week/i.test(t[3]!) ? 7 : 1);
  return { window: `${t[2] ? `${t[1]} to ${t[2]}` : `around ${t[1]}`} ${t[3]!.toLowerCase()}s, the delivery option they paid for`, inside: now - placed <= last * DAY };
}

export function describeOrder(o: OrderNode, now: number): string {
  const placed = Date.parse(o.createdAt);
  const items = o.lineItems.nodes.map((l) => `${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}`).join(', ');
  const country = o.shippingAddress?.countryCodeV2 ?? null;
  // Express: paid at checkout or added as the express upgrade product. The owner's rule on offering the upgrade reads this.
  const express = /express/i.test(o.shippingLine?.title ?? '') || o.lineItems.nodes.some((l) => /express/i.test(l.title));
  const head = `Order ${o.name}, placed ${o.createdAt.slice(0, 10)}${country ? `, shipping to ${country}` : ''}: ${items}. ${express ? 'This order is already on express shipping: never offer the express upgrade.' : 'This order is on standard shipping, not express.'}`;
  if (o.cancelledAt) return `${head} Shopify shows it as cancelled. Hand this to the team (category order_status).`;
  const tracked = o.fulfillments.flatMap((f) => f.trackingInfo.map((t) => ({ ...t, status: f.displayStatus, at: Date.parse(f.createdAt) }))).filter((t) => t.number);
  if (tracked.length) {
    const t = tracked[0]!;
    const stuck = t.status !== 'DELIVERED' && now - t.at > 7 * DAY;
    // A UK parcel with no courier link from Shopify still gets one: UK orders go with DPD.
    const lines = tracked.map((x) => `tracking number ${x.number}${x.company ? ` with ${x.company}` : country === 'GB' ? ' with DPD' : ''}${x.url ? ` (${x.url})` : country === 'GB' ? ` (${DPD_UK})` : ''}`).join('; ');
    // Label made but the courier has not scanned the parcel yet (owner, 2026-12-05).
    if (/^LABEL_|^CONFIRMED$|^READY_FOR_PICKUP$/.test(t.status ?? '') && now - t.at > 2 * DAY && !stuck) return `${head} A label was made on ${new Date(t.at).toISOString().slice(0, 10)} but the courier has not scanned the parcel yet (${lines}). Give the tracking number and the link, say the courier has not scanned it yet and we are chasing it, and never promise a date. Do not hand it to the team, unless this chat already gave them this tracking number and they are chasing again (then category order_status).`;
    if (t.status === 'DELIVERED') return `${head} It has shipped and the courier shows it as delivered: ${lines}. Tell them, and if they have not got it, hand it to the team.`;
    if (stuck) return `${head} It shipped on ${new Date(t.at).toISOString().slice(0, 10)} but the courier has not shown it as delivered after more than a week (${lines}). Say sorry, give the tracking number and the link once with the Track Your Order page ${TRACK_PAGE}, and never ask them to check it: it is late and they know. Say we are chasing the warehouse and the courier and hand it to the team (category order_status). Never promise a date.`;
    return `${head} It has shipped: ${lines}. Send the tracking number with the courier and the link shown here, name no other courier, and give the Track Your Order page ${TRACK_PAGE}.`;
  }
  const { window, inside } = deliveryWindow(o, placed, now);
  if (inside) return `${head} It has not shipped yet and is still inside the usual window (${window}, we do not ship at weekends). Say tracking is not available yet because it is still being prepared, give that window, and say the tracking number is sent as soon as it ships. Do not hand this to the team.`;
  return `${head} It has not shipped yet and is past the usual window (${window}). Do not give a new date: say sorry, say tracking is not available yet and the team is on it, and hand it to the team (category order_status).`;
}

/** The note for the brain, or '' when the latest message is not about an order or nothing can be matched. */
export async function orderLookupNote(env: Env, opts: { text: string; phone: string | null; email: string | null; number?: string | null; now: number }): Promise<string> {
  const number = opts.number ?? null;
  if (!asksAboutOrder(opts.text) && !orderNumberIn(opts.text)) return '';
  const phone = digits(opts.phone);
  const email = (opts.email ?? '').trim().toLowerCase();
  if (phone.length < 9 && !email.includes('@') && !number) return '';
  const terms = [email.includes('@') ? `email:"${email}"` : '', phone.length >= 9 ? `phone:"+${phone}"` : '', number ? `name:${number}` : ''].filter(Boolean);
  let nodes: OrderNode[] = [];
  let by = 'order number';
  try {
    const res = await adminGraphQL<{ orders: { nodes: OrderNode[] } }>(env, QUERY, { q: terms.join(' OR ') });
    const all = res.orders?.nodes ?? [];
    // Shopify's search is loose: keep only the order with exactly that number, or orders whose own phone or email is the customer's.
    nodes = number ? all.filter((o) => digits(o.name) === number) : [];
    if (!nodes.length) {
      nodes = all.filter((o) => ownsOrder(o, email, phone));
      by = email ? 'email' : 'phone number';
    }
  } catch (err) {
    console.error('order lookup failed', err);
    return 'Order lookup: Shopify could not be checked just now. If they ask about an order they placed, say sorry, say you are checking with the team, and hand it to the team (category order_status).';
  }
  if (!nodes.length) {
    return 'Order lookup: no order in Shopify matches this customer\'s order number, phone number or email. If they say they ordered, ask for the order number or the email they used at checkout, and if they already gave both, hand it to the team (category order_status): it may be an order from another store.';
  }
  return `Order lookup (Shopify, matched by ${by === 'order number' ? 'the order number they gave' : `this customer's own ${by}`}; share only the items, the status and the tracking, never a name, an address, a phone number or an email): ${nodes.slice(0, 2).map((o) => describeOrder(o, opts.now)).join(' ')} Follow these instructions exactly and never promise a date.`;
}

/** The order number in the owner's own words to Ask the agent: "customer 212838", "order #21023", "#21023". */
export const ownerOrderIn = (text: string): string | null =>
  /(?:\b(?:order|customer|buyer)\s*(?:number|num|no\.?|id)?\s*(?:is\s*)?[:#]?\s*|#)(\d{4,7})\b/i.exec(text)?.[1] ?? null;

/** One order for the owner: who to write to and what it is. */
export interface OwnerOrder { name: string; first_name: string | null; email: string | null; phone: string | null; facts: string }

// The same order with its money: what was paid, what Shopify shows as refunded and a refund that failed.
const OWNER_QUERY = QUERY.replace('displayFulfillmentStatus', `displayFulfillmentStatus displayFinancialStatus
  totalPriceSet { shopMoney { amount currencyCode } }
  refunds(first: 5) { createdAt note totalRefundedSet { shopMoney { amount currencyCode } } }
  transactions(first: 10) { kind status createdAt amountSet { shopMoney { amount currencyCode } } }`);
const cash = (m?: Money | null): string | null => {
  const n = Number(m?.shopMoney?.amount);
  return m?.shopMoney && n > 0 ? (m.shopMoney.currencyCode === 'GBP' ? `£${n.toFixed(2)}` : `${n.toFixed(2)} ${m.shopMoney.currencyCode}`) : null;
};

/** What the owner's agent is told about one order: what it is, where it is and the money. */
export function ownerOrderFacts(o: OrderNode): string {
  const iso = o.shippingAddress?.countryCodeV2 ?? null;
  const items = o.lineItems.nodes.map((l) => `${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}`).join(', ');
  const tracking = o.fulfillments.flatMap((f) => f.trackingInfo).filter((t) => t.number).map((t) => `${t.number}${t.company ? ` with ${t.company}` : ''}`).join(', ');
  const status = o.cancelledAt ? 'cancelled' : tracking ? `shipped, tracking ${tracking}` : 'not shipped yet';
  const total = cash(o.totalPriceSet);
  const refunds = (o.refunds ?? []).map((r) => ({ sum: cash(r.totalRefundedSet), at: r.createdAt.slice(0, 10), note: (r.note ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) })).filter((r) => r.sum);
  const failed = (o.transactions ?? []).filter((t) => t.kind === 'REFUND' && /FAIL|ERROR/.test(t.status) && cash(t.amountSet));
  return [
    `Order ${o.name}, placed ${o.createdAt.slice(0, 10)}${iso ? `, shipping to ${iso}` : ''}. Items: ${items || 'not shown'}. Status: ${status}.`,
    total ? `Order total: ${total}${o.displayFinancialStatus ? `, payment ${o.displayFinancialStatus.toLowerCase().replace(/_/g, ' ')}` : ''}.` : '',
    // Shopify only records that a refund was made: the owner knows whether the money arrived.
    refunds.length ? `Refunds recorded in Shopify (a record, not proof the money reached them): ${refunds.map((r) => `${r.sum} on ${r.at}`).join(', ')}.` : total ? 'No refund is recorded in Shopify for this order.' : '',
    ...refunds.filter((r) => r.note).map((r) => `Staff note on the refund of ${r.at}, for the owner only and never for the customer: "${r.note}"`),
    ...failed.map((t) => `A refund of ${cash(t.amountSet)} to their original payment was tried on ${t.createdAt.slice(0, 10)} and failed.`),
  ].filter(Boolean).join(' ');
}

/** The order with exactly this number, or null. Throws when Shopify cannot be read. Read only. */
export async function findOrder(env: Env, number: string): Promise<OwnerOrder | null> {
  const read = (query: string) => adminGraphQL<{ orders: { nodes: OrderNode[] } }>(env, query, { q: `name:${number}` });
  // If Shopify refuses the money fields, the order is still found without them.
  const res = await read(OWNER_QUERY).catch(() => read(QUERY));
  const o = (res.orders?.nodes ?? []).find((n) => digits(n.name) === number);
  if (!o) return null;
  const iso = o.shippingAddress?.countryCodeV2 ?? null;
  return {
    name: o.name, first_name: (o.shippingAddress?.firstName ?? '').trim() || null,
    email: (o.email ?? '').trim().toLowerCase() || null,
    phone: toE164(o.phone, iso, 'GB') ?? toE164(o.shippingAddress?.phone, iso, 'GB'),
    facts: ownerOrderFacts(o),
  };
}

const RECENT = `query($n: Int!) { orders(first: $n, sortKey: CREATED_AT, reverse: true) { nodes {
  name createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
  totalPriceSet { shopMoney { amount currencyCode } }
  shippingAddress { countryCodeV2 firstName }
  lineItems(first: 3) { nodes { title variantTitle } }
} } }`;
interface RecentNode { name: string; createdAt: string; cancelledAt: string | null; displayFinancialStatus: string | null; displayFulfillmentStatus: string | null;
  totalPriceSet?: { shopMoney?: { amount: string; currencyCode: string } | null } | null; shippingAddress?: { countryCodeV2: string | null; firstName: string | null } | null; lineItems: { nodes: { title: string; variantTitle: string | null }[] } }

/** The newest orders as one plain line each, newest first, for Ask the agent. Throws when Shopify cannot be read. Read only. */
export async function recentOrders(env: Env, n = 10): Promise<string[]> {
  const res = await adminGraphQL<{ orders: { nodes: RecentNode[] } }>(env, RECENT, { n });
  return (res.orders?.nodes ?? []).map((o) => {
    const money = o.totalPriceSet?.shopMoney;
    const items = o.lineItems.nodes.map((l) => `${l.title}${l.variantTitle ? ` (${l.variantTitle})` : ''}`).join(', ');
    const state = o.cancelledAt ? 'cancelled' : `${(o.displayFinancialStatus ?? 'unknown').toLowerCase().replace(/_/g, ' ')}, ${(o.displayFulfillmentStatus ?? 'unknown').toLowerCase().replace(/_/g, ' ')}`;
    return `${o.name}, ${o.createdAt.slice(0, 16).replace('T', ' ')} UTC, ${money ? `${money.amount} ${money.currencyCode}` : 'total not shown'}, ${o.shippingAddress?.firstName ?? 'no name'}${o.shippingAddress?.countryCodeV2 ? ` (${o.shippingAddress.countryCodeV2})` : ''}, ${items || 'items not shown'}, ${state}`;
  });
}
