// Unfinished checkouts from the owner's Paxora dashboard. Paxora is the shop's checkout and has no API we
// know of, so the laptop reads the list in the owner's own signed in tab (extension/content/paxora.js) and
// posts it here every half hour. The rows go into the same `checkouts` table as Shopify's, so the nightly
// run, its rules and the Recovery screen treat them alike. Nothing is sent from here.
import type { CheckoutRow, Env } from '../types';
import { all, uid } from '../lib/db';
import { logEvent } from '../lib/events';
import { getSettings, getState, setState } from '../lib/settings';
import { DAY, MIN } from '../lib/time';
import { upsertCheckouts, type NormalCheckout } from '../shopify/checkouts';
import { toE164 } from '../shopify/phone';

export const PAXORA_KEY = 'paxora';
/** What the last read found, for the Recovery screen and ACX Details. `shape` has no customer text in it. */
export interface PaxoraStatus {
  at: number; state: string; detail: string; found: number; added: number; other_shop: number; device: string;
  /** People who were already on the list with no date beside them when they were first read: never messaged. */
  backlog: number;
  /** The first read that stored people. Until there is one, everyone with no date is old backlog. */
  base_at: number | null;
  /** The last read that found the list, whatever came after. */
  ok_at: number | null; shape: unknown;
}

const MAX_PEOPLE = 200;
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
/** What this shop sells. A basket with items and none of these belongs to another shop on the same Paxora account. */
const SHOP_PRODUCT = /\bacx\b|\b\d{3,4}\s?w\b|\b\d{2}\s?v\b|\be-?bikes?\b|\b(?:conversion kit|hub motor|torque arm|controller|throttle|battery|charger)\b/i;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

export interface PaxoraPerson extends Omit<NormalCheckout, 'id' | 'token'> { who: string; started: number | null; other_shop: boolean }

/** One person as the page gave them, checked and tidied. Null when there is no usable email or number. */
export function normalisePerson(raw: unknown, defaultCountry: string, now: number): PaxoraPerson | null {
  const p = obj(raw);
  const email = text(p.email, 160).toLowerCase();
  const country = /^[A-Za-z]{2}$/.test(text(p.country, 2)) ? text(p.country, 2).toUpperCase() : null;
  const phoneRaw = text(p.phone, 40) || null;
  const phone = toE164(phoneRaw, country, defaultCountry);
  const okEmail = EMAIL.test(email) ? email : null;
  if (!phone && !okEmail) return null;
  // A name is letters. Anything else the page handed over as a name (a number, an email, a label) is dropped.
  const nameOk = (s: string) => /^\p{L}[\p{L}'’. -]{0,78}$/u.test(s);
  const name = nameOk(text(p.name, 80)) ? text(p.name, 80) : '';
  const first = nameOk(text(p.first_name, 40)) ? text(p.first_name, 40) : name.split(' ')[0] ?? '';
  const started = typeof p.started === 'number' && p.started > now - 400 * DAY && p.started <= now + 5 * MIN ? Math.round(p.started) : null;
  const items = (Array.isArray(p.items) ? p.items : []).slice(0, 8)
    .map((i) => ({ title: text(obj(i).title, 120), quantity: Math.min(99, Math.max(1, Math.round(Number(obj(i).quantity) || 1))) })).filter((i) => i.title);
  const total = Number(text(p.total, 20) || NaN);
  const link = text(p.link, 600);
  return {
    who: phone ?? okEmail!, started,
    other_shop: items.length > 0 && !items.some((i) => SHOP_PRODUCT.test(i.title)),
    name, first_name: first || null, email: okEmail, phone_raw: phoneRaw, phone_e164: phone, country,
    total: Number.isFinite(total) && total > 0 ? total.toFixed(2) : null,
    currency: /^[A-Za-z]{3}$/.test(text(p.currency, 3)) ? text(p.currency, 3).toUpperCase() : null,
    // Never the Paxora dashboard's own address: a customer who follows it lands on the owner's sign in page.
    items, recovery_url: /^https:\/\/[^\s]+$/.test(link) && !/^https:\/\/app\.paxora\.io(?:[/?#]|$)/i.test(link) ? link : null,
    created_at_shop: started, updated_at_shop: started, completed_at: p.completed === true ? now : null,
    // Paxora's list does not say who ticked marketing: counted as not ticked, so "only people who agreed" skips them.
    consent_sms: false, consent_email: false,
  };
}

export interface PaxoraAnswer { enabled: boolean; shop: { names: string[] }; next_ms: number; found: number; added: number }

/** The laptop's report: `hello` asks what to do, anything else is the result of a read. */
export async function handlePaxora(env: Env, deviceId: string, body: unknown, now: number): Promise<PaxoraAnswer> {
  const db = env.DB;
  const settings = await getSettings(db);
  const b = obj(body);
  const state = text(b.state, 20) || 'unknown';
  const store = settings.store;
  const names = [...new Set([store.name, store.name.replace(/\s+/g, ''), store.domain, store.myshopify_domain].map((n) => String(n || '').toLowerCase().trim()).filter((n) => n.length >= 4))];
  const answer: PaxoraAnswer = { enabled: settings.recovery.enabled, shop: { names }, next_ms: 30 * MIN, found: 0, added: 0 };
  if (state === 'hello' || !settings.recovery.enabled) return answer;

  const prior = await getState<PaxoraStatus | null>(db, PAXORA_KEY, null);
  let otherShop = Math.max(0, Math.round(Number(b.other_shop) || 0));
  let backlog = prior?.backlog ?? 0;
  let baseAt = prior?.base_at ?? null;
  if (state === 'ready') {
    const people = (Array.isArray(b.people) ? b.people : []).slice(0, MAX_PEOPLE)
      .map((p) => normalisePerson(p, store.default_country, now)).filter((p): p is PaxoraPerson => Boolean(p));
    otherShop += people.filter((p) => p.other_shop).length;
    const mine = people.filter((p) => !p.other_shop);
    // The same person on the next read is the same row, however long they stay on the list: by who they are.
    const whos = JSON.stringify([...new Set(mine.flatMap((p) => [p.phone_e164, p.email]).filter((x): x is string => Boolean(x)))]);
    const known = await all<Pick<CheckoutRow, 'id' | 'phone_e164' | 'email' | 'status' | 'created_at_shop' | 'updated_at'>>(
      db, `SELECT id, phone_e164, email, status, created_at_shop, updated_at FROM checkouts WHERE source = 'paxora' AND (phone_e164 IN (SELECT value FROM json_each(?)) OR LOWER(email) IN (SELECT value FROM json_each(?))) ORDER BY first_seen_at ASC`, whos, whos,
    );
    const idOf = new Map<string, string>();
    const rowOf = new Map(known.map((k) => [k.id, k]));
    // Their newest row speaks for them, and one still waiting for its reminder before one that is finished.
    const open = (id: string): boolean => ['new', 'queued'].includes(rowOf.get(id)!.status);
    for (const k of known) for (const key of [k.phone_e164, k.email?.toLowerCase()]) if (key && !(idOf.has(key) && open(idOf.get(key)!) && !open(k.id))) idOf.set(key, k.id);
    // Someone who was dealt with (messaged, bought, too old) and is on the list again with a later date, or after
    // days off the list, left a NEW checkout: it gets a row of its own, and the cooldown rule decides the rest.
    const cameBack = (id: string, started: number | null): boolean => {
      const k = rowOf.get(id)!;
      if (k.status === 'new' || k.status === 'queued') return false;
      return started ? started > (k.created_at_shop ?? k.updated_at) + 3 * DAY : now - k.updated_at > 3 * DAY;
    };
    // A link is only theirs when nobody else on the list has it and its path carries a token. The shop's own
    // address on every row would otherwise make them all look like one checkout.
    const linkCount = new Map<string, number>();
    for (const p of mine) if (p.recovery_url) linkCount.set(p.recovery_url, (linkCount.get(p.recovery_url) ?? 0) + 1);
    for (const p of mine) if (p.recovery_url && (linkCount.get(p.recovery_url)! > 1 || !/[A-Za-z0-9_-]*\d[A-Za-z0-9_-]{7,}|[A-Za-z0-9_-]{7,}\d/.test(p.recovery_url.replace(/^https:\/\/[^/]+/, '')))) p.recovery_url = null;
    const seen = new Set<string>();
    const list: NormalCheckout[] = [];
    const fresh: NormalCheckout[] = [];
    for (const p of mine) {
      if (seen.has(p.who)) continue;
      seen.add(p.who);
      const { who: _who, started: _started, other_shop: _other, ...row } = p;
      let id = idOf.get(p.who) ?? (p.email ? idOf.get(p.email) : undefined);
      if (id && cameBack(id, p.started)) id = undefined;
      const c: NormalCheckout = { id: id ?? uid('px'), token: null, ...row };
      if (!id) fresh.push(c);
      list.push(c);
    }
    // Someone new with no date beside them could have been on the list for weeks: "you left your basket" a
    // month late is worse than nothing. They only count as new when the laptop was watching (a read that
    // stored people before, the last good read under 12 hours ago) and only a few turn up at once. After a
    // longer gap they are stored as started at the last good read, the earliest they can have come, so the
    // run's own "too old" rule decides. The rest are stored as started long ago and are never messaged.
    const undated = fresh.filter((c) => !c.created_at_shop);
    const based = Boolean(prior?.base_at) && undated.length <= 10;
    const watching = based && now - (prior?.ok_at ?? 0) < 12 * 60 * MIN;
    if (undated.length && !watching) {
      if (!based) backlog += undated.length;
      for (const c of undated) c.created_at_shop = c.updated_at_shop = (based && prior?.ok_at) || now - 60 * DAY;
    }
    // `since` is now: only the rows named by id are looked at, and never another row that shares a link.
    if (list.length) await upsertCheckouts(db, list, 'paxora', now);
    answer.found = list.length;
    answer.added = fresh.length;
    if (list.length) baseAt ??= now;
    if (fresh.length) await logEvent(db, { level: 'info', type: 'paxora', channel: 'whatsapp', message: `Paxora: ${fresh.length} new unfinished ${fresh.length === 1 ? 'checkout' : 'checkouts'} read from your Paxora tab.` });
  } else {
    answer.next_ms = 5 * MIN; // not readable yet: look again soon
  }

  const status: PaxoraStatus = {
    at: now, state, detail: text(b.detail, 200), found: answer.found, added: answer.added, other_shop: otherShop, device: deviceId, backlog, base_at: baseAt,
    ok_at: state === 'ready' ? now : prior?.ok_at ?? null,
    shape: b.shape && JSON.stringify(b.shape).length <= 8000 ? b.shape : null,
  };
  // Two laptops: the one that is not signed in to Paxora must not hide a good read by the other.
  const hides = prior && prior.state === 'ready' && state !== 'ready' && prior.device !== deviceId && now - prior.at < 3 * 60 * MIN;
  if (!hides) await setState(db, PAXORA_KEY, status);
  return answer;
}

/** One plain line about Paxora for the Recovery screen and ACX Details. */
export function paxoraLine(s: PaxoraStatus | null, now: number): string {
  if (!s) return 'Paxora: not read yet. It needs extension 0.7.14 on the laptop and the Paxora tab open and signed in.';
  const mins = Math.max(0, Math.round((now - s.at) / MIN));
  const ago = mins < 2 ? 'just now' : mins < 90 ? `${mins} minutes ago` : `${Math.round(mins / 60)} hours ago`;
  const other = `${s.other_shop ? ` ${s.other_shop} from another shop left out.` : ''}${s.backlog ? ` ${s.backlog} already on the list had no date, so they get no message. New ones from now on do.` : ''}`;
  switch (s.state) {
    case 'ready': return s.found ? `Paxora: ${s.found} unfinished ${s.found === 1 ? 'checkout' : 'checkouts'} read ${ago}.${other}` : `Paxora: the list was read ${ago} and nobody is on it.${other} If Paxora does show people, copy the report for Claude.`;
    case 'logged_out': return `Paxora: sign in on the Paxora tab on your laptop (checked ${ago}).`;
    case 'wrong_store': return `Paxora: the tab is showing another shop (checked ${ago}). Switch it to this shop.`;
    case 'no_tab': return `Paxora: the Paxora tab is not open on the laptop (checked ${ago}).`;
    case 'unread': return `Paxora: the list is open but the agent could not read the people on it (checked ${ago}). Copy the report for Claude.`;
    case 'no_page': return `Paxora: the tab is open but the list of unfinished checkouts was not found (checked ${ago}). Open that list on the tab once, or copy the report for Claude.`;
    default: return `Paxora: the tab did not answer (checked ${ago}).`;
  }
}

export const paxoraStatus = (db: D1Database) => getState<PaxoraStatus | null>(db, PAXORA_KEY, null);
