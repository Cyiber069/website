import { afterAll, describe, expect, it } from 'vitest';
import { api, inbound, sql, unique } from '../helpers/client';
import { codeAskedFor } from '../../src/discounts';

// Ask the agent (src/routes/ask.ts): the owner's own chat on the dashboard. Mock brain, Shopify stood in by test_fake_shopify.
const fakeShopify = (mode: string | null) => mode
  ? sql(`INSERT INTO settings (key, value, updated_at) VALUES ('state:test_fake_shopify', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, [JSON.stringify(mode), Date.now()])
  : sql(`DELETE FROM settings WHERE key = 'state:test_fake_shopify'`);
const ask = (text: string, images: unknown[] = []) => api('/api/ask', { body: { messages: [{ from: 'owner', text }], images } });
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

afterAll(() => fakeShopify(null));

describe('Ask the agent', () => {
  it('sees the shop right now, finds a customer chat by name or number and drafts a reply the owner sends into that chat', async () => {
    const name = `Zebedee ${unique('q')}`;
    const t = `${unique('4479')}@c.us`;
    const first = await inbound('whatsapp', t, [{ external_id: unique('m'), direction: 'in', body: 'will the 2000w fit a carrera vengeance' }], { title: name, contact: { name, phone: '+447911123456' } });
    const conv = first.conversation_id!;
    // A plain question: the live numbers are read, no chat is attached.
    const plain = await ask('What needs me right now?');
    expect(plain.status).toBe(200);
    expect(plain.data.used).toMatchObject({ shop: true, chats: [], orders: 0 });
    expect(plain.data.send).toBeNull();
    // By first name, by full name and by phone number: the same chat. Nothing is queued by asking.
    const queued = async () => (await sql(`SELECT parts FROM outbox WHERE conversation_id = ? AND source = 'manual'`, [conv])).data.results;
    for (const q of [`what did zebedee ask`, `tell ${name} yes it fits`, 'tell +44 7911 123456 yes it fits']) {
      const r = await ask(q);
      expect(r.data.used.chats, q).toEqual([{ name, channel: 'whatsapp' }]);
      if (q.startsWith('tell')) expect(r.data.send).toMatchObject({ conversation: conv, channel: 'whatsapp', name });
    }
    expect(await queued()).toHaveLength(0);
    // The owner presses Send: it goes into that chat through the Inbox send route.
    const draft = (await ask(`tell ${name} yes it fits`)).data.send;
    expect((await api(`/api/conversations/${draft.conversation}/send`, { body: { text: draft.message } })).status).toBe(200);
    expect((await queued()).map((r: { parts: string }) => JSON.parse(r.parts)[0])).toEqual([draft.message]);
    // A follow up with no name keeps the same chat. A name nobody has finds nothing.
    const follow = await api('/api/ask', { body: { messages: [{ from: 'owner', text: `what did ${name} ask` }, { from: 'agent', text: 'About the fit.' }, { from: 'owner', text: 'reply and say it ships monday' }] } });
    expect(follow.data.send).toMatchObject({ conversation: conv });
    expect((await ask('what did Qwertyuiop ask')).data.used.chats).toEqual([]);
    // Do not contact: the chat is still read, but there is no Send button.
    await sql('UPDATE contacts SET opted_out = 1 WHERE id = (SELECT contact_id FROM conversations WHERE id = ?)', [conv]);
    const blocked = await ask(`tell ${name} we have a sale on`);
    expect(blocked.data.send).toBeNull();
    expect(blocked.data.reply).toMatch(/Do not contact/);
  });
  it('answers a question and takes pictures', async () => {
    const res = await ask('what do I say to this customer', [{ media_type: 'image/png', data: PIXEL }]);
    expect(res.status).toBe(200);
    expect(res.data.reply).toMatch(/what do I say.*1 pictures/);
    expect(res.data.made).toBeNull();
  });

  it('voice typing: the tidy call fixes a misheard word and adds nothing', async () => {
    const res = await api('/api/ask/tidy', { body: { text: 'can you perform the order for jake' } });
    expect(res.status).toBe(200);
    expect(res.data.text).toBe('Can you confirm the order for jake');
  });

  it('saves "learn this" to Knowledge and uses the standard £20 for a code with no amount', async () => {
    const res = await ask('learn this: Ireland standard delivery is £15 and takes 30 to 50 days');
    expect(res.data.learned).toMatch(/Ireland/);
    expect(res.data.reply).toMatch(/Saved to Knowledge/);
    const rows = await sql(`SELECT content FROM kb_docs WHERE source = 'learned' AND source_ref = 'ask'`);
    expect(JSON.stringify(rows)).toMatch(/30 to 50 days/);
    await fakeShopify('created');
    const code = await ask('make ACX27 a discount code');
    expect(code.data.made).toEqual({ code: 'ACX27', amount: 20, ok: true });
  });

  it('makes a discount code the owner names', async () => {
    await fakeShopify('created');
    const res = await ask('make the code JAKE20 for £25 off');
    expect(res.data.made).toEqual({ code: 'JAKE20', amount: 25, ok: true });
    expect(res.data.reply).toMatch(/JAKE20 is live in Shopify: £25 off/);
  });

  it('says so when Shopify refuses the code', async () => {
    await fakeShopify('taken');
    const res = await ask('make the code JAKE20');
    expect(res.data.made.ok).toBe(false);
    expect(res.data.reply).toMatch(/could not make the code JAKE20/);
  });

  it('never makes a code the owner did not type', () => {
    expect(codeAskedFor('make the code JAKE20', 'JAKE20')).toBe('JAKE20');
    expect(codeAskedFor('what should I reply to this screenshot', 'FREE500')).toBeNull();
    expect(codeAskedFor('JAKE20 asked about delivery', 'JAKE20')).toBeNull();
  });

  it('says so plainly when only the text only AI can answer and a picture was added', async () => {
    await api('/api/connections/brain', { method: 'PUT', body: { provider: 'workers_ai' } });
    try {
      const blind = await ask('', [{ media_type: 'image/png', data: PIXEL }]);
      expect(blind.status).toBe(200);
      expect(blind.data.reply).toMatch(/cannot look at pictures/);
      // Words alone still get an answer.
      expect((await ask('what is the warranty')).data.reply).toMatch(/Mock answer/);
    } finally { await api('/api/connections/brain', { method: 'PUT', body: { provider: 'auto' } }); }
    // Back on Claude: a picture with no words is answered.
    expect((await ask('', [{ media_type: 'image/png', data: PIXEL }])).data.reply).toMatch(/1 pictures/);
  });

  it('refuses a broken picture and an empty question', async () => {
    expect((await ask('hi', [{ media_type: 'image/gif', data: PIXEL }])).status).toBe(400);
    expect((await ask('   ')).status).toBe(400);
  });
});

describe('Weekly report', () => {
  it('gives this week, the list of weeks and refuses a day that is not a Monday', async () => {
    const res = await api('/api/reports/weekly');
    expect(res.status).toBe(200);
    expect(res.data.report.week).toBe(res.data.this_week);
    expect(res.data.weeks[0]).toBe(res.data.this_week);
    expect(typeof res.data.report.chats).toBe('number');
    expect((await api('/api/reports/weekly?week=2026-12-01')).status).toBe(400);
  });
});

describe('Refund and chargeback messages', () => {
  it('get no reply at all and open an Urgent item marked refund', async () => {
    const { inbound, unique } = await import('../helpers/client');
    const out = await inbound('whatsapp', `${unique('4479')}@c.us`, [{ external_id: unique('m'), direction: 'in', body: 'This is taking too long. I want a refund or I will do a chargeback' }]);
    expect(out.action).toBe('escalate');
    expect(out.jobs).toEqual([]);
    const u = (await sql('SELECT category, reason FROM urgent WHERE conversation_id = ?', [out.conversation_id])).data.results[0];
    expect(u.category).toBe('refund_return');
    const sent = (await sql('SELECT COUNT(*) AS n FROM outbox WHERE conversation_id = ?', [out.conversation_id])).data.results[0];
    expect(sent.n).toBe(0);
  });
});
