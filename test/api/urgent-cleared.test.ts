// The owner answers a customer by hand (from the phone or the app, not the dashboard): that chat's open
// Urgent items are cleared on the next read, so nobody answers the same thing twice (owner, 2026-11-25).
import { describe, expect, it } from 'vitest';
import { api, finish, inbound, sql, sync, unique } from '../helpers/client';

const urgentOf = async (convId: string) => (await sql(`SELECT status, owner_answer FROM urgent WHERE conversation_id = ? ORDER BY created_at`, [convId])).data.results as { status: string; owner_answer: string | null }[];

describe('Urgent clears itself when the owner answers in the chat', () => {
  it('dismisses the open Urgent item once the owner writes to that customer by hand', async () => {
    const thread = unique('uc');
    const t0 = Date.now() - 60_000;
    const asked = await inbound('whatsapp', thread, [{ external_id: unique('m'), direction: 'in', body: 'unknown-question about the moon warranty', ts: t0 }]);
    expect(asked.action).toBe('escalate');
    const convId = asked.conversation_id!;
    expect((await urgentOf(convId)).map((u) => u.status)).toEqual(['open']);
    // The laptop is told to watch that chat, so it looks again when our side wrote last (extension 0.7.7).
    const watched = async () => ((await sync(['whatsapp'])).data as unknown as { watch: { channel: string; key: string }[] }).watch.some((w) => w.channel === 'whatsapp' && w.key === thread);
    expect(await watched()).toBe(true);

    // The owner replies from their phone: the extension reads it as an outgoing message the agent did not send.
    await inbound('whatsapp', thread, [
      { external_id: unique('m'), direction: 'in', body: 'unknown-question about the moon warranty', ts: t0 },
      { external_id: unique('m'), direction: 'out', body: 'Hi, the warranty is 12 months, I will sort it for you', ts: Date.now() },
    ]);
    const after = await urgentOf(convId);
    expect(after.map((u) => u.status)).toEqual(['dismissed']);
    expect(after[0]!.owner_answer).toMatch(/yourself/);
    expect(await watched()).toBe(false);
    // No reply from the agent is left queued for that chat.
    const queued = (await sql(`SELECT COUNT(*) AS n FROM outbox WHERE conversation_id = ? AND status IN ('pending', 'leased', 'review') AND source IN ('auto', 'holding')`, [convId])).data.results[0].n;
    expect(queued).toBe(0);
  });

  it('also clears it when the owner answers from Inbox or ACX Details, in the same minute, or when the laptop finds their reply on top', async () => {
    const ask = async (thread: string, ts = Date.now()) => {
      const r = await inbound('whatsapp', thread, [{ external_id: unique('m'), direction: 'in', body: 'unknown-question about the moon charger', ts }]);
      expect(r.action).toBe('escalate');
      return r;
    };
    // 1. Sent from Inbox (ACX Details uses the same route): cleared once the laptop has sent it, not before.
    const a = await ask(unique('uc'));
    const sent = await api<{ outbox_id: string }>(`/api/conversations/${a.conversation_id}/send`, { body: { text: 'The charger is 3A, it is in the box' } });
    expect((await urgentOf(a.conversation_id!)).map((u) => u.status)).toEqual(['open']);
    await sync(['whatsapp']);
    expect((await finish(sent.data.outbox_id, { status: 'sent', sent_external_ids: [unique('s')] })).status).toBe(200);
    expect((await urgentOf(a.conversation_id!)).map((u) => u.status)).toEqual(['dismissed']);

    // 2. Typed in the app in the same minute: the page only shows the minute, so the reply looks older than the item.
    const thread = unique('uc');
    const minute = Math.floor(Date.now() / 60_000) * 60_000;
    const b = await ask(thread, minute);
    await inbound('whatsapp', thread, [{ external_id: unique('m'), direction: 'out', body: 'It is a 3A charger mate', ts: minute }]);
    expect((await urgentOf(b.conversation_id!)).map((u) => u.status)).toEqual(['dismissed']);

    // 3. The laptop refuses the agent's own line because the owner's reply is already in the chat.
    const c = await ask(unique('uc'));
    const held = (await sql(`SELECT id FROM outbox WHERE conversation_id = ? AND source = 'holding'`, [c.conversation_id])).data.results[0]?.id as string | undefined;
    if (held) {
      await finish(held, { status: 'failed', error_code: 'owner_replied', error: 'You already replied to this customer yourself', retryable: false });
      expect((await urgentOf(c.conversation_id!)).map((u) => u.status)).toEqual(['dismissed']);
    }
    expect(held).toBeTruthy();
  });

  it('leaves the Urgent item alone when nobody answered by hand', async () => {
    const thread = unique('uc');
    const asked = await inbound('whatsapp', thread, [{ external_id: unique('m'), direction: 'in', body: 'unknown-question about the moon battery', ts: Date.now() }]);
    expect(asked.action).toBe('escalate');
    expect((await urgentOf(asked.conversation_id!)).map((u) => u.status)).toEqual(['open']);
  });

  const MIN = 60_000;
  const say = (direction: 'in' | 'out', body: string, ts: number) => ({ external_id: unique('m'), direction, body, ts });
  const jobsOf = async (convId: string) => (await sql(`SELECT status FROM outbox WHERE conversation_id = ? ORDER BY created_at`, [convId])).data.results.map((r: { status: string }) => r.status) as string[];
  // Two half hours: a minute in which a daily job runs (the evening check ups) skips this sweep, the next one does it.
  const halfHour = async () => {
    const next = Math.ceil(Date.now() / (30 * MIN)) * 30 * MIN;
    await api('/api/test/cron', { as: 'public', body: { now: next } });
    return api('/api/test/cron', { as: 'public', body: { now: next + 30 * MIN } });
  };

  it('drops a draft with no card, read an hour late, and the laptop is told to look at that chat', async () => {
    const thread = unique('uc');
    const asked = say('in', 'how fast is the 1000w kit', Date.now() - 30 * 3_600_000); // over a day old: drafted for the owner, never sent
    const r = await inbound('whatsapp', thread, [asked]);
    expect(r.action).toBe('review');
    expect(await jobsOf(r.conversation_id!)).toEqual(['review']);
    const watch = ((await sync(['whatsapp'])).data as unknown as { watch: { key: string }[] }).watch;
    expect(watch.some((w) => w.key === thread)).toBe(true);
    await inbound('whatsapp', thread, [asked, say('out', 'About 30 mph mate', Date.now() - 60 * MIN)]);
    expect(await jobsOf(r.conversation_id!)).toEqual(['cancelled']);
  });

  it('clears a card made after the owner had already answered, and one that was missed before', async () => {
    const thread = unique('uc');
    const asked = say('in', 'unknown-question about the moon fork', Date.now() - 20 * MIN);
    const r = await inbound('whatsapp', thread, [asked]);
    expect(r.action).toBe('escalate');
    // Answered 15 minutes ago, the card is from now: the laptop was asleep and the server decided without it.
    const answer = say('out', 'That fork fits', Date.now() - 15 * MIN);
    await sql(`INSERT INTO messages (id, conversation_id, direction, author, external_id, body, kind, status, ts, created_at) VALUES (?, ?, 'out', 'owner', ?, ?, 'text', 'sent', ?, ?)`,
      [unique('x'), r.conversation_id, answer.external_id, answer.body, answer.ts, Date.now()]);
    await halfHour();
    expect((await urgentOf(r.conversation_id!)).map((u) => u.status)).toEqual(['dismissed']);
    expect((await jobsOf(r.conversation_id!)).every((s) => s === 'cancelled')).toBe(true);
  });

  it('never clears a question the customer asked after the owner wrote', async () => {
    const thread = unique('uc');
    const first = say('in', 'hi', Date.now() - 50 * MIN);
    await inbound('whatsapp', thread, [first]);
    const r = await inbound('whatsapp', thread, [first, say('out', 'Hi mate how can I help', Date.now() - 40 * MIN), say('in', 'unknown-question about the moon chain', Date.now() - 30 * MIN)]);
    expect(r.action).toBe('escalate');
    await halfHour();
    expect((await urgentOf(r.conversation_id!)).map((u) => u.status)).toEqual(['open']);
  });

  it('opens no card when Stop was pressed, or the owner answered, while the AI was still thinking', async () => {
    const run = async (meanwhile: (convId: string, thread: string) => Promise<unknown>) => {
      const thread = unique('uc');
      const pending = inbound('whatsapp', thread, [say('in', 'mock-slow-2000 unknown-question about the moon gears', Date.now() - 5000)]);
      let convId = '';
      for (let i = 0; i < 40 && !convId; i++) {
        await new Promise((r) => setTimeout(r, 50));
        convId = (await sql('SELECT id FROM conversations WHERE external_thread_id = ? AND processing_until IS NOT NULL', [thread])).data.results[0]?.id ?? '';
      }
      expect(convId).toBeTruthy();
      await meanwhile(convId, thread);
      return { r: await pending, cards: (await urgentOf(convId)).length, jobs: (await jobsOf(convId)).length };
    };
    const answered = await run((convId) => sql(`INSERT INTO messages (id, conversation_id, direction, author, body, kind, status, ts, created_at) VALUES (?, ?, 'out', 'owner', 'sorted mate', 'text', 'sent', ?, ?)`, [unique('x'), convId, Date.now(), Date.now()]));
    expect([answered.r.reason, answered.cards, answered.jobs]).toEqual(['owner_replied', 0, 0]);
    const stopped = await run(() => api('/api/agent-toggle', { body: { enabled: false } }));
    await api('/api/agent-toggle', { body: { enabled: true } });
    expect([stopped.r.reason, stopped.cards, stopped.jobs]).toEqual(['agent_off', 0, 0]);
  });

  it('names a laptop whose extension is too old to see those answers', async () => {
    const r = await inbound('whatsapp', unique('uc'), [say('in', 'unknown-question about the moon pump', Date.now())]);
    expect(r.action).toBe('escalate');
    await sql(`INSERT INTO devices (id, name, token_hash, created_at, last_seen_at, version) VALUES (?, 'Old laptop', ?, ?, ?, '0.7.6')`, [unique('d'), unique('h'), Date.now(), Date.now()]);
    await api('/api/test/bust', { as: 'public', body: {} });
    const list = (await api<{ old_laptops: string[] }>('/api/urgent')).data;
    expect(list.old_laptops).toContain('Old laptop');
    await sql(`DELETE FROM devices WHERE name = 'Old laptop'`);
  });
});
