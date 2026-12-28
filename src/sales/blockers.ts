// What is stopping each customer from ordering (owner, 2026-12-26). The brain notes it in the same call as the
// reply (SalesRead.blocker), this file keeps it, does the money sums and answers the owner's yes or no.
// A discount that would lose money never reaches the owner: the customer gets the best price line instead.
import { countryFromPhone, localise, storedRates } from '../brain/currency';
import { insertDiscount } from '../discounts';
import { approveCodeRequest } from '../discounts/agent';
import { all, clip, one, run } from '../lib/db';
import { HttpError, bad } from '../lib/http';
import { DAY } from '../lib/time';
import { sendUrgentDraft } from '../pipeline/urgent';
import type { Blocker, Channel, ContactRow, ConversationRow, Env } from '../types';
import { ACX27_OFF, dealFor, loadMargins, isKit, marginFor, profitAt, type BuyerMoney } from './margins';

export const BEST_PRICE_LINE = "I can't go lower on this one sorry. The site price is already the sale price and the code ACX27 takes £30 off at checkout. You can also spread the cost with Klarna or Shop Pay.";

/** The same for a kit on its own, which no code works on. */
const KIT_PRICE_LINE = "I can't go lower on the kit sorry. The site price is already the sale price. You can spread the cost with Klarna or Shop Pay.";

/** Their budget in pounds. Unknown currency or no rate: 0, so no sum is made from it. */
export async function inPounds(db: D1Database, b: Blocker, phone: string | null): Promise<number> {
  const code = (b.currency || countryFromPhone(phone)?.currency || 'GBP').toUpperCase();
  if (!b.budget || code === 'GBP') return b.budget;
  const rate = (await storedRates(db))?.rates[code];
  return rate ? Math.round(b.budget / rate) : 0;
}

/**
 * A buyer the brain wants to hand over because of their budget. Returns the line to send them when the owner
 * does not need to be asked (we would lose money, it is a kit on its own, or ACX27 already covers it), else null.
 */
export async function budgetReply(db: D1Database, product: string | null, b: Blocker): Promise<{ line: string; answer: 'loss' | 'kit' | null } | null> {
  if (isKit(product)) return { line: KIT_PRICE_LINE, answer: 'kit' };
  const deal = dealFor({ product, price: b.price, delivery: b.delivery, budget: b.budget }, await loadMargins(db));
  if (deal?.verdict === 'loss') return { line: BEST_PRICE_LINE, answer: 'loss' };
  if (deal?.verdict === 'acx27') return { line: `The code ACX27 takes £30 off at checkout so that comes to £${b.price + b.delivery - ACX27_OFF}. Do you want to go with it?`, answer: null };
  return null;
}

/** Keep what is stopping them. A later message fills in what was missing and never wipes what they said before. */
export async function saveBlocker(db: D1Database, conversationId: string, product: string | null, b: Blocker, answer: 'loss' | 'kit' | null, now: number): Promise<void> {
  await run(
    db,
    `INSERT INTO sales_blockers (conversation_id, reason, detail, product, price, delivery, budget, buy_when, answer, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(conversation_id) DO UPDATE SET reason = excluded.reason, detail = excluded.detail, product = COALESCE(excluded.product, product),
       price = COALESCE(excluded.price, price), delivery = COALESCE(excluded.delivery, delivery), budget = COALESCE(excluded.budget, budget),
       buy_when = COALESCE(excluded.buy_when, buy_when), answer = COALESCE(excluded.answer, answer), updated_at = excluded.updated_at`,
    conversationId, b.reason, clip(b.detail, 300), product, b.price || null, b.price ? b.delivery : null, b.budget || null, clip(b.when, 80) || null, answer, now, now,
  );
}

type Row = BuyerMoney & {
  conversation_id: string; reason: string; detail: string; buy_when: string | null; answer: 'yes' | 'no' | 'loss' | 'kit' | null; off: number | null; created_at: number; updated_at: number;
  channel: Channel; title: string; display_name: string | null; bought_at: number | null; urgent_id: string | null;
};

const SELECT = `SELECT b.*, cv.channel, cv.title, cv.bought_at, ct.display_name, u.id AS urgent_id
  FROM sales_blockers b JOIN conversations cv ON cv.id = b.conversation_id LEFT JOIN contacts ct ON ct.id = cv.contact_id
  LEFT JOIN (SELECT id, conversation_id FROM urgent WHERE status = 'open' AND category = 'budget') u ON u.conversation_id = b.conversation_id`;

/** The screen: everybody from the last 30 days, the ones waiting for a yes or no first. */
export async function blockersView(env: Env, now: number) {
  const rows = await all<Row>(env.DB, `${SELECT} WHERE b.updated_at >= ? ORDER BY u.id IS NULL, b.updated_at DESC LIMIT 200`, now - 30 * DAY);
  const margins = await loadMargins(env.DB);
  return {
    blockers: rows.map((r) => {
      const deal = r.urgent_id ? dealFor(r, margins) : null;
      return {
        conversation_id: r.conversation_id, channel: r.channel, customer: r.display_name || r.title || 'Customer', reason: r.reason, detail: r.detail, product: r.product,
        price: r.price, delivery: r.delivery, budget: r.budget, buy_when: r.buy_when, answer: r.answer, off: r.off, updated_at: r.updated_at,
        bought: Boolean(r.bought_at && r.bought_at >= r.created_at), ask: Boolean(r.urgent_id), deal,
      };
    }),
    no_line: BEST_PRICE_LINE,
    margins,
  };
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** JAKE60K7Q: their name, the pounds off and three random letters so nobody can guess it. */
function newCode(name: string | null, off: number): string {
  const first = (name ?? '').normalize('NFD').split(/\s/)[0]!.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 12);
  const tail = [...crypto.getRandomValues(new Uint8Array(3))].map((n) => LETTERS[n % LETTERS.length]).join('');
  return `${first.length >= 2 ? first : 'ACX'}${off}${tail}`;
}

/** The owner's answer on a card. Yes makes a code that works once and sends it in the chat. No sends the best price line. */
export async function answerBlocker(env: Env, conversationId: string, a: { yes: boolean; off: number | null; sure: boolean }, now: number): Promise<{ text: string; code: string | null }> {
  const db = env.DB;
  const row = await one<Row>(db, `${SELECT} WHERE b.conversation_id = ?`, conversationId);
  if (!row) throw new HttpError(404, 'blocker_not_found');
  if (!row.urgent_id) throw new HttpError(409, 'not_open', 'This one was already answered');
  const done = (answer: 'yes' | 'no', off: number | null) => run(db, 'UPDATE sales_blockers SET answer = ?, off = ?, updated_at = ? WHERE conversation_id = ?', answer, off, now, conversationId);
  if (!a.yes) {
    await sendUrgentDraft(env, row.urgent_id, BEST_PRICE_LINE);
    await done('no', null);
    return { text: BEST_PRICE_LINE, code: null };
  }
  if (isKit(row.product)) throw bad('kit', 'Codes only work on bundles and batteries, so it would not take anything off this kit.');
  const off = a.off ?? dealFor(row, [])?.off ?? 0;
  if (!Number.isInteger(off) || off < 1 || off > 500) throw bad('invalid_amount', 'Pick a whole number of pounds from 1 to 500.', { field: 'off' });
  if (row.price && off >= row.price) throw bad('invalid_amount', 'That is the whole price.', { field: 'off' });
  const m = row.price ? marginFor(await loadMargins(db), row.product, row.price) : null;
  const left = m ? profitAt(m, row.price!, off) : null;
  if (left !== null && left < 0 && !a.sure) throw new HttpError(409, 'loses_money', `At £${off} off you lose about £${Math.abs(left).toFixed(2)} on this sale.`);

  const conv = (await one<ConversationRow>(db, 'SELECT * FROM conversations WHERE id = ?', conversationId))!;
  const contact = await one<ContactRow>(db, 'SELECT * FROM contacts WHERE id = ?', conv.contact_id);
  const code = newCode(contact?.display_name ?? null, off);
  const link = conv.sales_link ? ` You can order here ${conv.sales_link}` : '';
  const text = localise(`Good news, we can do £${off} off for you. Use the code ${code} at checkout. It works one time and goes in place of ACX27.`, contact?.phone, (await storedRates(db))?.rates) + link;
  const draft = await insertDiscount(db, { conv, contact, code, amount: off, applies_to: 'bundles and batteries', expires_at: null, usage_limit: 1, message_text: text, made_by: 'owner', now });
  // Tied to the card, so approving it also closes the card (src/discounts/agent.ts).
  await run(db, 'UPDATE urgent SET discount_id = ? WHERE id = ?', draft.id, row.urgent_id);
  try {
    await approveCodeRequest(env, draft.id, { text, now });
  } catch (err) {
    // Not made in Shopify: nothing was sent, so nothing stays behind and the owner can press Yes again.
    await run(db, 'UPDATE urgent SET discount_id = NULL WHERE id = ?', row.urgent_id);
    await run(db, `DELETE FROM discount_codes WHERE id = ? AND status = 'draft'`, draft.id);
    // Shopify could not make the code. The words for that case name a button this screen does not have, so say what works here.
    if (err instanceof HttpError && err.code === 'needs_confirm') throw new HttpError(409, 'needs_confirm', 'Shopify could not make the code, so nothing was sent. Check Shopify on the Connections screen, then press Yes again.');
    throw err;
  }
  await done('yes', off);
  return { text, code };
}
