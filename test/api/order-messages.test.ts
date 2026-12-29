// The thank you for a new order and "your order has shipped" (src/shopify/shipped.ts), end to end
// against a fake Shopify: what is queued, that a look that failed loses no order, and that the chat
// keeps the order number.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, cron, finish, sql, sync, unique } from '../helpers/client';
// @ts-expect-error plain JS helper
import { startFakeShopify } from '../helpers/fake-shopify.mjs';

let shop: Awaited<ReturnType<typeof startFakeShopify>>;
const MIN = 60_000;
const due = () => sql(`INSERT INTO settings (key, value, updated_at) VALUES ('state:shipped_at', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, [JSON.stringify(Date.now() - 31 * MIN), Date.now()]);
const order = (name: string, over: Record<string, unknown> = {}) => ({
  name, createdAt: new Date(Date.now() - MIN).toISOString(), email: `${unique('buyer')}@example.com`, phone: null, cancelledAt: null,
  shippingAddress: { phone: '07700 900' + String(100 + Math.floor(Math.random() * 899)), firstName: 'Sam', countryCodeV2: 'GB' }, fulfillments: [],
  displayFulfillmentStatus: 'UNFULFILLED', lineItems: { nodes: [{ title: 'ACX 2000W Kit', variantTitle: '27.5 inch' }] }, ...over,
});
const queued = async (ref: string) => (await sql('SELECT id, channel, status, target, parts FROM outbox WHERE ref_id = ? ORDER BY created_at', [ref])).data.results;

beforeAll(async () => {
  shop = await startFakeShopify();
  await api('/api/test/shopify-base', { as: 'public', body: { url: shop.url } });
  expect((await api('/api/connections/shopify', { method: 'PUT', body: { admin_token: 'shpat_test_token_0001' } })).status).toBe(200);
  await sql(`DELETE FROM settings WHERE key IN ('state:shipped_at', 'state:shipped_ok')`);
});
afterAll(async () => {
  await api('/api/connections/shopify', { method: 'PUT', body: { admin_token: '' } });
  await api('/api/test/shopify-base', { as: 'public', body: { url: null } });
  await sql(`DELETE FROM settings WHERE key IN ('state:shipped_at', 'state:shipped_ok')`);
  await shop.stop();
});

describe('order messages', () => {
  it('thanks a new order once, on WhatsApp, and the chat keeps the order number', async () => {
    await cron(); // the first look only marks the start
    const name = `#${90000 + Math.floor(Math.random() * 9999)}`;
    shop.state.orders = [order(name)];
    await due(); await cron();
    const rows = await queued(`thanks:${name}`);
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe('whatsapp');
    expect(rows[0].parts).toContain(`Your order ${name} is confirmed`);
    // A second look at the same order sends nothing more.
    await due(); await cron();
    expect(await queued(`thanks:${name}`)).toHaveLength(1);
    // Sent: the chat is filed under the customer with the order number on it.
    const jobs = (await sync(['whatsapp'])).data.jobs as { id: string }[];
    const job = jobs.find((j) => j.id === rows[0].id);
    expect(job).toBeTruthy();
    expect((await finish(job!.id)).status).toBe(200);
    const conv = (await sql('SELECT cv.id, cv.context_notes, ct.order_name FROM conversations cv JOIN contacts ct ON ct.id = cv.contact_id WHERE cv.id = (SELECT conversation_id FROM outbox WHERE id = ?)', [rows[0].id])).data.results[0];
    expect(conv.order_name).toBe(name);
    expect(conv.context_notes).toContain(name);
    // The Inbox shows the order number with the name and finds the chat by it.
    const found = (await api(`/api/conversations?q=${encodeURIComponent(name)}`)).data.conversations as { id: string; customer: string }[];
    expect(found.find((c) => c.id === conv.id)?.customer).toBe(`Sam ${name}`);
  });

  it('goes by email when WhatsApp could not send it, and the laptop gets the number only', async () => {
    const [a, b] = [`#${70000 + Math.floor(Math.random() * 9999)}`, `#${60000 + Math.floor(Math.random() * 9999)}`];
    shop.state.orders = [order(a), order(b)];
    await due(); await cron();
    const [ja, jb] = [(await queued(`thanks:${a}`))[0], (await queued(`thanks:${b}`))[0]];
    // The laptop opens a new chat by its number, never by a first name that another saved chat may carry.
    const job = ((await sync(['whatsapp'])).data.jobs as { id: string; target: { title: string | null; phone: string } }[]).find((j) => j.id === ja.id)!;
    expect(job.target.title).toBeNull();
    expect(job.target.phone).toMatch(/^\+447700900/);
    // It fails for good on the laptop (not "number not on WhatsApp"): the customer still hears from the shop, by email.
    expect((await finish(ja.id, { status: 'failed', error_code: 'blocked', error: 'A WhatsApp pop-up needs you', retryable: false })).status).toBe(200);
    const afterA = await queued(`thanks:${a}`);
    expect(afterA.map((r: any) => [r.channel, r.status])).toEqual([['whatsapp', 'failed'], ['gmail', 'pending']]);
    expect(JSON.parse(afterA[1].parts)[0]).toContain('just reply to this email');
    expect((await sql(`SELECT message FROM events WHERE type = 'send_failed' ORDER BY ts DESC, id DESC LIMIT 1`)).data.results[0].message).toMatch(new RegExp(`order ${a}.*by email instead`));
    // One the laptop never got to in a day goes by email too.
    await sql('UPDATE outbox SET expires_at = ?, status = ? WHERE id = ?', [Date.now() - 1000, 'pending', jb.id]);
    await cron();
    expect((await queued(`thanks:${b}`)).map((r: any) => [r.channel, r.status])).toEqual([['whatsapp', 'expired'], ['gmail', 'pending']]);
  });

  it('loses no order when Shopify fails for a look', async () => {
    const name = `#${80000 + Math.floor(Math.random() * 9999)}`;
    // Shopify last answered 70 minutes ago. An order came in 50 minutes ago, then the look 31 minutes ago failed.
    await sql(`UPDATE settings SET value = ? WHERE key = 'state:shipped_ok'`, [JSON.stringify(Date.now() - 70 * MIN)]);
    shop.state.orders = [order(name, { createdAt: new Date(Date.now() - 50 * MIN).toISOString(), phone: null, shippingAddress: { phone: null, firstName: 'Ada', countryCodeV2: 'GB' } })];
    shop.state.failOrders = true;
    await due(); await cron();
    expect(await queued(`thanks:${name}`)).toHaveLength(0);
    // The owner can see it failed.
    expect((await sql(`SELECT message FROM events WHERE type = 'order_messages' AND level = 'warn' ORDER BY ts DESC LIMIT 1`)).data.results[0].message).toContain('Could not read new orders');
    // Shopify answers again: the order is still thanked, by email as it has no phone.
    shop.state.failOrders = false;
    await due(); await cron();
    const rows = await queued(`thanks:${name}`);
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe('gmail');
  });

  it('says how to fix it when Shopify will not show orders, tells the owner, and still thanks the buyer a day and a half later', async () => {
    const name = `#${60000 + Math.floor(Math.random() * 9999)}`;
    const HOUR = 60 * MIN;
    // Shopify last answered 40 hours ago. The order came in 30 hours ago and every look since was refused.
    await sql(`UPDATE settings SET value = ? WHERE key = 'state:shipped_ok'`, [JSON.stringify(Date.now() - 40 * HOUR)]);
    await sql(`DELETE FROM settings WHERE key IN ('state:shipped_alert_at', 'state:alert_last:stuck')`);
    shop.state.orders = [order(name, { createdAt: new Date(Date.now() - 30 * HOUR).toISOString() })];
    shop.state.denyOrders = true;
    await due(); await cron();
    expect(await queued(`thanks:${name}`)).toHaveLength(0);
    const warn = (await sql(`SELECT message FROM events WHERE type = 'order_messages' AND level = 'warn' ORDER BY ts DESC LIMIT 1`)).data.results[0].message;
    expect(warn).toContain('Protected customer data access'); // where to click
    expect(warn).toContain('not approved to access the Order object'); // Shopify's own words, whole
    expect((await sql(`SELECT value FROM settings WHERE key = 'state:shipped_alert_at'`)).data.results).toHaveLength(1); // the owner was told
    expect((await api('/api/connections/shopify/test', { method: 'POST' })).data.orders_error).toContain('Protected customer data access');
    // The owner switches the access on: the buyer from 30 hours ago still gets their thank you.
    shop.state.denyOrders = false;
    await due(); await cron();
    expect(await queued(`thanks:${name}`)).toHaveLength(1);
    expect((await api('/api/connections/shopify/test', { method: 'POST' })).data.orders_error).toBeUndefined();
  });

  it('Ask the agent writes a message for the order the owner names, and it goes out only on Send', async () => {
    const n = 212000 + Math.floor(Math.random() * 999);
    shop.state.orders = [order(`#${n}`, { email: 'pat@example.com' })];
    const res = await api('/api/ask', { body: { messages: [{ from: 'owner', text: `send an email to customer ${n} and tell them we have to charge an extra £120 because of shipping` }] } });
    expect(res.status).toBe(200);
    expect(res.data.send).toMatchObject({ order: `#${n}`, channel: 'email', name: 'Sam', to: { email: 'pat@example.com' } });
    expect(res.data.send.message).toContain('£120');
    const rows = () => sql(`SELECT channel, target, parts FROM outbox WHERE ref_id LIKE ?`, [`ask:#${n}:%`]).then((r) => r.data.results);
    expect(await rows()).toHaveLength(0);
    // Send: the address is read from Shopify again, and a second press queues nothing more.
    const body = { order: `#${n}`, channel: 'email', subject: res.data.send.subject, message: res.data.send.message };
    expect((await api('/api/ask/send', { body })).data).toMatchObject({ ok: true, queued: true, to: 'pat@example.com' });
    expect((await api('/api/ask/send', { body })).data.queued).toBe(false);
    const out = await rows();
    expect(out).toHaveLength(1);
    expect(out[0].channel).toBe('gmail');
    expect(out[0].target).toContain('pat@example.com');
    // An order Shopify does not have is never written to.
    expect((await api('/api/ask/send', { body: { ...body, order: '#999999' } })).status).toBe(400);
    expect((await api('/api/ask', { body: { messages: [{ from: 'owner', text: 'email customer 999998 and tell them it shipped' }] } })).data.send).toBeNull();
  });
  it('Ask warns before a bank details message goes out without the safety line', async () => {
    const n = 213000 + Math.floor(Math.random() * 999);
    shop.state.orders = [order(`#${n}`, { email: 'kim@example.com', totalPriceSet: { shopMoney: { amount: '595.0', currencyCode: 'GBP' } } })];
    const ask = (text: string) => api('/api/ask', { body: { messages: [{ from: 'owner', text }] } }).then((r) => r.data);
    // The test brain repeats the owner's words, so this draft asks for bank details with no safety line.
    const bare = await ask(`message order ${n} and ask for their sort code and account number for the refund`);
    expect(bare.send.order).toBe(`#${n}`);
    expect(bare.reply).toContain('Check the draft before you send');
    const safe = await ask(`message order ${n}: send your sort code and account number. We will never ask for your card number or PIN.`);
    expect(safe.reply).not.toContain('Check the draft before you send');
  });
  it('Ask reads the latest orders from Shopify only when the owner asks about orders', async () => {
    shop.state.orders = [order('#93001', { displayFinancialStatus: 'PAID', totalPriceSet: { shopMoney: { amount: '595.00', currencyCode: 'GBP' } } })];
    const ask = (text: string) => api('/api/ask', { body: { messages: [{ from: 'owner', text }] } });
    expect((await ask('will a 2000w fit a 26 inch wheel')).data.used.orders).toBe(0);
    const r = await ask('any new orders today?');
    expect(r.status).toBe(200);
    expect(r.data.used).toMatchObject({ orders: 1, shop: true });
  });
  it('keeps the Ask chat by day and reads it back without an AI call', async () => {
    const chat = [{ from: 'owner', text: 'how fast is the 2000W', at: 1 }, { from: 'agent', text: 'About 35 to 40mph.', at: 2 }, { mark: true, at: 3 }];
    expect((await api('/api/ask/chat', { method: 'PUT', body: { day: '2026-12-17', chat } })).status).toBe(200);
    await api('/api/ask/chat', { method: 'PUT', body: { day: '2026-12-18', chat: chat.slice(0, 1) } });
    const before = (await sql(`SELECT COUNT(*) AS n FROM llm_usage`)).data.results[0].n;
    const res = await api('/api/ask/chat?day=2026-12-17');
    expect(res.data.chat).toEqual(chat);
    expect(res.data.days.slice(0, 2)).toEqual(['2026-12-18', '2026-12-17']);
    expect((await sql(`SELECT COUNT(*) AS n FROM llm_usage`)).data.results[0].n).toBe(before);
    expect((await api('/api/ask/chat?day=2026-12-01')).data.chat).toEqual([]);
    expect((await api('/api/ask/chat?day=today')).status).toBe(400);
    expect((await api('/api/ask/chat', { method: 'PUT', body: { day: '2026-12-18', chat: 'x' } })).status).toBe(400);
  });
});
