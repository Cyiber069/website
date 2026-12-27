import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, finish, inbound, sql, unique } from '../helpers/client';

// What is stopping people from ordering (src/sales/blockers.ts). The mock buyer wants the 2000w bundle at 689 pounds.
const LINK = 'https://acxebikes.com/products/acx-2000w-bundle';
let n = 600;
const buyer = async (text: string, name = 'Jake Smith') => {
  const phone = `+447700900${n++}`;
  const thread = `${phone.slice(1)}@c.us`;
  const r = await inbound('whatsapp', thread, [{ external_id: unique('b'), direction: 'in', body: text }], { contact: { name, phone } });
  for (const j of r.jobs) await finish(j.id, { status: 'sent' });
  return { id: r.conversation_id!, said: r.jobs.map((j) => j.parts.join(' ')).join(' '), action: r.action, queries: r.queries! };
};
const card = async (id: string) => (await api('/api/blockers')).data.blockers.find((b: any) => b.conversation_id === id);
const answer = (id: string, body: unknown) => api(`/api/blockers/${id}/answer`, { body });
const outbox = async (id: string) => (await sql(`SELECT parts, status FROM outbox WHERE conversation_id = ? AND status = 'pending'`, [id])).data.results.map((r: any) => JSON.parse(r.parts).join(' '));

beforeAll(async () => {
  await api('/api/agent-toggle', { body: { enabled: true } });
  await api('/api/settings/channels', { method: 'PUT', body: { whatsapp: { mode: 'auto' } } });
  await sql(`INSERT INTO settings (key, value, updated_at) VALUES ('state:test_fake_shopify', '"created"', 1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
});
afterAll(async () => {
  await sql(`DELETE FROM settings WHERE key = 'state:test_fake_shopify'`);
  await api('/api/margins', { method: 'DELETE' });
  await sql(`UPDATE outbox SET status = 'cancelled' WHERE status = 'pending'`);
  await sql(`UPDATE urgent SET status = 'dismissed' WHERE status = 'open'`);
});

describe('what is stopping them from ordering', () => {
  it('asks without the margins, then a yes makes a one time code and sends it', async () => {
    const b = await buyer('over-budget 600 is all i have');
    expect(b.action).toBe('escalate');
    expect(b.queries).toBeLessThan(50);
    expect(await card(b.id)).toMatchObject({ ask: true, reason: 'price', budget: 600, price: 689, buy_when: 'on Friday', product: 'ACX 2000w bundle', deal: { off: 89, profit: null } });
    await sql('UPDATE conversations SET sales_link = ? WHERE id = ?', [LINK, b.id]);
    const res = await answer(b.id, { yes: true, off: 60 });
    expect(res.status).toBe(200);
    expect(res.data.code).toMatch(/^JAKE60[A-Z2-9]{3}$/);
    const [text] = await outbox(b.id);
    expect(text).toContain(`£60 off for you. Use the code ${res.data.code}`);
    expect(text).toContain(LINK);
    expect(text).not.toMatch(/[–—]/);
    expect((await sql('SELECT amount, usage_limit, shopify_status FROM discount_codes WHERE code = ?', [res.data.code])).data.results[0]).toEqual({ amount: 60, usage_limit: 1, shopify_status: 'created' });
    expect(await card(b.id)).toMatchObject({ ask: false, answer: 'yes', off: 60 });
    expect((await api('/api/urgent')).data.urgent.some((u: any) => u.conversation_id === b.id)).toBe(false);
    expect((await answer(b.id, { yes: true, off: 60 })).data.error).toBe('not_open');
  });

  it('never asks for a kit on its own: no code works on it', async () => {
    const b = await buyer('kit-only over-budget 600');
    expect(b.action).toBe('reply');
    expect(b.said).toMatch(/can't go lower on the kit/);
    expect(b.said).not.toContain('ACX27');
    expect(await card(b.id)).toMatchObject({ ask: false, answer: 'kit' });
  });

  it('a no sends the best price line', async () => {
    const b = await buyer('over-budget 590');
    expect((await answer(b.id, { yes: false })).status).toBe(200);
    expect((await outbox(b.id))[0]).toMatch(/can't go lower/);
    expect(await card(b.id)).toMatchObject({ ask: false, answer: 'no' });
  });

  it('with the margins it shows the profit, never asks for a loss, and warns before the owner gives one', async () => {
    const saved = await api('/api/margins', { body: { text: 'ACX 2000w bundle | 20Ah | 689 | 560' } });
    expect(saved.data.margins).toEqual([{ product: 'ACX 2000w bundle', version: '20Ah', price: 689, cost: 560, fees: true }]);
    const ok = await buyer('over-budget 600');
    expect((await card(ok.id)).deal).toEqual({ off: 89, profit: 40, verdict: 'ask' });
    const low = await buyer('over-budget 500');
    expect(low.action).toBe('reply');
    expect(low.said).toMatch(/can't go lower/);
    expect(await card(low.id)).toMatchObject({ ask: false, answer: 'loss', budget: 500 });
    expect((await api('/api/urgent')).data.urgent.some((u: any) => u.conversation_id === low.id)).toBe(false);
    const warn = await answer(ok.id, { yes: true, off: 150 });
    expect(warn.data.error).toBe('loses_money');
    expect(await outbox(ok.id)).toHaveLength(0);
    expect((await answer(ok.id, { yes: true, off: 150, sure: true })).status).toBe(200);
  });

  it('a code Shopify refuses leaves nothing behind and the card stays', async () => {
    const b = await buyer('over-budget 610');
    await sql(`UPDATE settings SET value = '"taken"' WHERE key = 'state:test_fake_shopify'`);
    expect((await answer(b.id, { yes: true, off: 79 })).status).toBe(409);
    await sql(`UPDATE settings SET value = '"created"' WHERE key = 'state:test_fake_shopify'`);
    expect(await outbox(b.id)).toHaveLength(0);
    expect((await sql('SELECT id FROM discount_codes WHERE conversation_id = ?', [b.id])).data.results).toHaveLength(0);
    expect((await card(b.id)).ask).toBe(true);
  });

  it('the margins stay with the owner', async () => {
    expect((await api('/api/blockers', { as: 'public' })).status).toBe(401);
    expect((await api('/api/blockers', { as: 'device' })).status).toBe(401);
    expect((await api('/api/margins', { as: 'public', body: { text: 'x' } })).status).toBe(401);
    expect(JSON.stringify((await api('/api/settings')).data)).not.toContain('560');
    expect((await api('/api/margins', { body: { text: 'nothing in here' } })).data.error).toBe('no_margins');
  });
});
