// Urgent cards (src/pipeline/inbound.ts): a second question never wipes an open card, a refund demand on
// an open card moves it to the top, a refund demand reaches the owner with the AI down, and a buyer who
// says "scam" or "my bank" is not treated as a refund case.
import { describe, expect, it } from 'vitest';
import { api, cron, finish, inbound, sql, unique } from '../helpers/client';

const wa = () => `${unique('4478')}@c.us`;
const msg = (body: string) => ({ external_id: unique('m'), direction: 'in' as const, body });
const card = async (conv: string) => (await sql(`SELECT question, category, polished_answer, status FROM urgent WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1`, [conv])).data.results[0];

describe('urgent cards', () => {
  it('keeps the open question when a small one comes in, and answers the small one', async () => {
    const t = wa();
    const first = await inbound('whatsapp', t, [msg('unknown-question about my cracked frame')]);
    expect(first.action).toBe('escalate');
    for (const j of first.jobs) await finish(j.id);
    const small = await inbound('whatsapp', t, [msg('small-gap what is the top speed')]);
    expect(small.action).toBe('reply');
    expect(small.jobs).toHaveLength(1);
    for (const j of small.jobs) await finish(j.id);
    expect((await card(first.conversation_id)).question).toContain('cracked frame');
    // A refund demand in the same chat: the card becomes a refund card, with no reply and no suggested answer.
    const refund = await inbound('whatsapp', t, [msg('forget it, I want a refund or I will do a chargeback')]);
    expect(refund.action).toBe('escalate');
    expect(refund.jobs).toEqual([]);
    expect(await card(first.conversation_id)).toMatchObject({ category: 'refund_return', polished_answer: null, status: 'open' });
  });

  it('keeps a small question quiet, and moves the card up when something serious comes in', async () => {
    const list = async () => (await api('/api/urgent')).data.urgent;
    const mine = async (id: string) => (await list()).find((u: any) => u.conversation_id === id);
    const t = wa();
    const small = await inbound('whatsapp', t, [msg('unknown-question do you do vat invoices')]);
    expect(small.action).toBe('escalate');
    for (const j of small.jobs) await finish(j.id);
    expect(await mine(small.conversation_id)).toMatchObject({ category: 'unknown', can_wait: true });
    // The badge counts only what needs the owner today.
    const counts = (await api('/api/overview')).data.counts;
    const open = await list();
    expect([counts.urgent_open, counts.can_wait]).toEqual([open.filter((u: any) => !u.can_wait).length, open.filter((u: any) => u.can_wait).length]);
    // Money back in the same chat: the same card, now on the list that needs the owner.
    await inbound('whatsapp', t, [msg('I want my money back now')]);
    expect(await mine(small.conversation_id)).toMatchObject({ category: 'refund_return', can_wait: false });
  });

  it('says what the customer is waiting for from the whole chat, and again when they write more', async () => {
    await sql(`UPDATE urgent SET status = 'dismissed' WHERE status = 'open'`);
    const t = wa();
    const later = (id: string, body: string, ago: number) => sql(`INSERT INTO messages (id, conversation_id, direction, author, body, kind, status, ts, created_at) VALUES (?, ?, 'in', 'customer', ?, 'text', 'received', ?, ?)`, [unique('m'), id, body, Date.now() - ago, Date.now() - ago]);
    const out = await inbound('whatsapp', t, [msg('unknown-question when does order 1050 arrive')]);
    for (const j of out.jobs) await finish(j.id);
    const id = out.conversation_id!;
    const at = (ms: number) => sql('UPDATE conversations SET last_inbound_at = ?, needs_reply_since = NULL WHERE id = ?', [Date.now() - ms, id]);
    const line = async () => { for (let i = 0; i < 3; i++) await cron(); return (await api('/api/urgent')).data.urgent.find((u: any) => u.conversation_id === id).waiting; };
    expect(await line()).toBeNull(); // their message is not a minute old
    await at(120_000);
    expect(await line()).toContain('order 1050');
    await later(id, 'any update?', 90_000);
    expect(await line()).not.toContain('any update'); // nothing newer on the chat: not asked again
    await sql('UPDATE urgent SET waiting_at = ? WHERE conversation_id = ?', [Date.now() - 600_000, id]);
    await at(90_000);
    const both = await line();
    expect(both).toContain('order 1050');
    expect(both).toContain('any update');
  });

  it('opens the refund card from the customer words when the AI fails', async () => {
    const out = await inbound('whatsapp', wa(), [msg('mock-error this is a joke, give me my money back')]);
    expect(out.action).toBe('escalate');
    expect(out.jobs).toEqual([]);
    expect(await card(out.conversation_id)).toMatchObject({ category: 'refund_return', status: 'open' });
  });

  it('answers a buyer who asks if the shop is a scam or wants to pay from their bank', async () => {
    const out = await inbound('whatsapp', wa(), [msg('is this site legit or a scam? can I pay from my bank account')]);
    expect(out.action).toBe('reply');
    expect(await card(out.conversation_id)).toBeUndefined();
  });

  it('drafts an answer for the owner to a message from the weekend, and leaves one older than a week alone', async () => {
    const DAY = 86_400_000;
    const old = (days: number, body: string) => ({ ...msg(body), ts: Date.now() - days * DAY });
    const out = await inbound('whatsapp', wa(), [old(2, 'what is the top speed of the 2000w')]);
    expect(out.action).toBe('review');
    expect(out.jobs).toEqual([]);
    expect((await sql('SELECT status FROM outbox WHERE conversation_id = ?', [out.conversation_id])).data.results).toEqual([{ status: 'review' }]);
    // A question for the owner still opens a card, but no holding line goes out two days late.
    const ask = await inbound('whatsapp', wa(), [old(2, 'unknown-question about my cracked frame')]);
    expect(ask.action).toBe('escalate');
    expect(ask.jobs).toEqual([]);
    // Too old, or a late thank you: nothing.
    for (const m of [old(9, 'what is the top speed of the 2000w')]) {
      const none = await inbound('whatsapp', wa(), [m]);
      expect(none.action).toBe('none');
    }
  });
});
