import { afterAll, describe, expect, it } from 'vitest';
import { api, finish, inbound, sql, sync, unique } from '../helpers/client';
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
  it('a pasted list becomes a send list: one press, then one at a time, also to numbers that are not saved', async () => {
    const phone = () => `+447${String(Math.floor(1e8 + Math.random() * 9e8))}`;
    const [pa, pb, pc] = [phone(), phone(), phone()];
    // The third person asked not to be contacted.
    const first = await inbound('whatsapp', `${pc.slice(1)}@c.us`, [{ external_id: unique('m'), direction: 'in', body: 'stop' }], { title: 'Cy Stop', contact: { name: 'Cy Stop', phone: pc } });
    await sql('UPDATE contacts SET opted_out = 1 WHERE id = (SELECT contact_id FROM conversations WHERE id = ?)', [first.conversation_id]);
    const tag = unique('t');
    const paste = `Ann Able, ${pa}\n\nHey Ann, it's ACX Ebikes. Any questions before you order? ${tag}\n\nBo Best, ${pb} (check stock first)\n\nHey Bo, have you got a battery already? ${tag}\n\nCy Stop, ${pc}\n\nHey Cy ${tag}`;
    const jobs = async () => (await sql(`SELECT id, status, not_before, target, parts, kind, source FROM outbox WHERE ref_id LIKE 'asklist:%' AND parts LIKE ? ORDER BY not_before`, [`%${tag}%`])).data.results;

    const shown = await ask(paste);
    expect(shown.status).toBe(200);
    expect(shown.data.send).toBeNull();
    expect(shown.data.list.rows.map((r: any) => [r.name, r.phone, r.note, r.blocked])).toEqual([['Ann Able', pa, '', false], ['Bo Best', pb, 'check stock first', false], ['Cy Stop', pc, '', true]]);
    expect(await jobs()).toHaveLength(0); // nothing goes anywhere by asking
    // "Send them" in the next message means this list. A message about an order does not bring the list back.
    const talk = (text: string) => api<any>('/api/ask', { body: { messages: [{ from: 'owner', text: paste }, { from: 'agent', text: 'Here is the list.' }, { from: 'owner', text }] } });
    expect((await talk('ok send them')).data.list.rows).toHaveLength(3);
    expect((await talk('message order 990001 and tell them their kit ships Monday')).data.list).toBeNull();
    // After the press (the screen says so in the agent's turn) "did it send them all?" never brings a fresh card that says nothing was sent.
    const after = await api<any>('/api/ask', { body: { messages: [{ from: 'owner', text: paste }, { from: 'agent', text: 'Here is the list.\n\nA send list of 3 people was shown to the owner (they pressed Send. Right now: Ann Able sent, Bo Best waiting its turn).' }, { from: 'owner', text: 'did it send them all?' }] } });
    expect(after.data.list).toBeNull();
    expect(after.data.reply).not.toMatch(/Nothing has been sent yet/);
    // "Send them" one turn later brings the same list.
    const later = await api('/api/ask', { body: { messages: [{ from: 'owner', text: paste }, { from: 'agent', text: 'Here it is.' }, { from: 'owner', text: 'send them one at a time' }] } });
    expect(later.data.list.rows).toHaveLength(3);
    expect((await api('/api/ask', { body: { messages: [{ from: 'owner', text: paste }, { from: 'agent', text: 'Here it is.' }, { from: 'owner', text: 'how is today going' }] } })).data.list).toBeNull();

    // The press: Do not contact is left out whatever the browser says, and the two others are spaced out.
    const list = shown.data.list;
    const sent = await api('/api/ask/send-list', { body: { list: list.id, items: list.rows.map((r: any, i: number) => ({ i, message: r.message })) } });
    expect(sent.data).toMatchObject({ ok: true, queued: 2 });
    const queued = await jobs();
    expect(queued.map((j: any) => [j.kind, j.source, JSON.parse(j.target).phone])).toEqual([['new_chat', 'manual', pa], ['new_chat', 'manual', pb]]);
    expect(queued[1].not_before - queued[0].not_before).toBe(120_000);
    expect(Math.abs(queued[0].not_before - Date.now())).toBeLessThan(60_000); // it starts at the press, whatever the hour
    expect((await api('/api/ask/send-list', { body: { list: list.id, items: [{ i: 0, message: 'again' }] } })).status).toBe(400);

    // Both due at once (the laptop was off): still one a sync, and the next only after the gap.
    await sql(`UPDATE outbox SET not_before = 0 WHERE id IN (?, ?)`, [queued[0].id, queued[1].id]);
    const mine = async () => ((await sync(['whatsapp'])).data.jobs as { id: string }[]).filter((j) => queued.some((q: any) => q.id === j.id));
    // A laptop on an extension before 0.7.10 cannot open a new number, so it gets none of them and the card says why.
    const syncAs = (version: string) => api<any>('/api/agent/sync', { as: 'device', body: { version, status: { channels: { whatsapp: { state: 'ready', unread: 0, busy: false } } } } });
    expect(((await syncAs('0.7.9')).data.jobs as { id: string }[]).filter((j) => queued.some((q: any) => q.id === j.id))).toHaveLength(0);
    expect((await api(`/api/ask/list/${list.id}`, { method: 'GET' })).data.hold).toMatch(/older extension \(0\.7\.9\).*new extension/);
    const one = await mine();
    expect((await api(`/api/ask/list/${list.id}`, { method: 'GET' })).data.hold).toBe('');
    expect(one.map((j) => j.id)).toEqual([queued[0].id]);
    expect(await mine()).toHaveLength(0);
    await finish(one[0]!.id, { status: 'sent' });
    expect(await mine()).toHaveLength(0);
    expect((await api(`/api/ask/list/${list.id}`, { method: 'GET' })).data.states.map((x: any) => x.state)).toEqual(['sent', 'waiting', 'new']);
    await sql(`UPDATE outbox SET sent_at = sent_at - 120000 WHERE id = ?`, [queued[0].id]);
    // The same words to the same person never queue twice, also from the list pasted again.
    const again = (await ask(paste)).data.list;
    expect((await api('/api/ask/send-list', { body: { list: again.id, items: [{ i: 0, message: again.rows[0].message }] } })).data.queued).toBe(0);
    // Stop the rest: the one still waiting comes off the queue.
    expect((await api(`/api/ask/list/${list.id}/stop`, { body: {} })).data).toMatchObject({ stopped: 1 });
    expect(await mine()).toHaveLength(0);
    expect((await jobs()).map((j: any) => j.status)).toEqual(['sent', 'cancelled']);
    // One message for a number typed in the question, with no chat and no order.
    const solo = phone();
    const single = await ask(`message ${solo}: Hi it is ACX ${tag}`);
    expect(single.data.list.rows).toMatchObject([{ phone: solo, message: `Hi it is ACX ${tag}` }]);
  });

  it('knows what customers said back across chats, and answers from the saved chat when the laptop is off', async () => {
    const name = `Obadiah ${unique('q')}`;
    const t = `${unique('4478')}@c.us`;
    const now = Date.now();
    await inbound('whatsapp', t, [
      { external_id: unique('m'), direction: 'out', body: "Hey, I saw you were looking at the 2000W bundle. What's stopping you from ordering, is it the price?", ts: now - 60_000 },
      { external_id: unique('m'), direction: 'in', body: 'honestly the price, and I get paid on the 4th', ts: now - 30_000 },
    ], { title: name, contact: { name } });
    const r = await ask('What have people been saying when we ask what is stopping them, is it the price?');
    expect(r.status).toBe(200);
    expect(r.data.used.said).toBeGreaterThanOrEqual(1);
    expect((await ask('What needs me right now?')).data.used.said).toBeNull();
    // No laptop can open WhatsApp: the saved chat still gets a full answer, with no "cannot read" tacked on.
    await sql(`UPDATE devices SET last_seen_at = 0`);
    const off = await api('/api/ask', { body: { messages: [{ from: 'owner', text: `read the chat with ${name} and tell me what they said` }], can_read: true } });
    expect(off.data.reading).toBeUndefined();
    expect(off.data.used.chats).toEqual([{ name, channel: 'whatsapp' }]);
    expect(off.data.reply).not.toMatch(/cannot open WhatsApp/);
  });

  it('keeps the answer under the id the screen gave, for a screen that left before it came', async () => {
    const rid = unique('r').replace(/[^a-z0-9]/g, '').padEnd(10, 'x');
    expect((await api(`/api/ask/answer/${rid}`)).data).toEqual({ state: 'waiting' });
    const live = await api(`/api/ask?rid=${rid}`, { body: { messages: [{ from: 'owner', text: 'Will a 2000W fit a Trek Marlin 7?' }] } });
    const kept = await api(`/api/ask/answer/${rid}`);
    expect(kept.data.state).toBe('done');
    expect(kept.data.body.reply).toBe(live.data.reply);
    // A question the server refuses is kept as a failure, so the screen stops waiting.
    const bad = unique('r').replace(/[^a-z0-9]/g, '').padEnd(10, 'x');
    expect((await api(`/api/ask?rid=${bad}`, { body: { messages: [{ from: 'owner', text: '' }] } })).status).toBe(400);
    expect((await api(`/api/ask/answer/${bad}`)).data.state).toBe('failed');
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

  it('reads a WhatsApp chat on the laptop, says when it cannot, and sends the follow up to that person only', async () => {
    const say = (messages: { from: string; text: string }[], more: Record<string, unknown> = {}) => api('/api/ask', { body: { messages, can_read: true, ...more } });
    const syncAs = (version: string) => api<any>('/api/agent/sync', { as: 'device', body: { version, status: { channels: { whatsapp: { state: 'ready', unread: 0, busy: false } } } } });
    const name = `Kgotla ${unique('q').replace(/[^a-z]/g, '')}`;
    const q = { from: 'owner', text: `Read the messages with ${name} on WhatsApp and tell me if the kit came` };
    // An old extension cannot do it, and the owner is told what to do.
    await syncAs('0.7.8');
    const old = await say([q]);
    expect(old.data.reading).toBeUndefined();
    expect(old.data.reply).toMatch(/older extension.*0\.7\.9/);
    // Asked from somewhere that cannot wait for the laptop (Jarvis): nothing is queued.
    await syncAs('0.7.9');
    expect((await say([q], { can_read: false })).data.reading).toBeUndefined();
    const started = (await say([q])).data.reading;
    expect(started).toMatchObject({ name });
    const command = (await syncAs('0.7.9')).data.commands.find((x: any) => x.id === started.id);
    expect(command).toMatchObject({ type: 'read_chat', lane: 'whatsapp:inbox', name });
    expect((await api(`/api/ask/read/${started.id}`)).data.state).toBe('waiting');
    // Two chats fit: the owner is asked which one.
    const report = (body: Record<string, unknown>) => api('/api/agent/read-chat', { as: 'device', body });
    await report({ id: started.id, ok: false, error_code: 'thread_not_found', candidates: [`${name} One`, `${name} Two`] });
    expect((await api(`/api/ask/read/${started.id}`)).data).toMatchObject({ state: 'failed', error: expect.stringContaining(`${name} One, ${name} Two`) });
    // The chat of someone who is in no Inbox. The ages are worked out for the model.
    const next = (await say([q])).data.reading;
    const jid = '4479' + String(Date.now()).slice(-8);
    const day = 86_400_000;
    expect((await report({ id: next.id, ok: true, title: name, jid: `${jid}@c.us`, phone: `+${jid}`, messages: [
      { direction: 'out', body: 'your new kit is on the way', kind: 'text', ts: Date.now() - 6 * day }, { direction: 'in', body: 'nice one', kind: 'text', ts: Date.now() - 4.2 * day }] })).status).toBe(200);
    expect((await api(`/api/ask/read/${next.id}`)).data).toMatchObject({ state: 'done', name });
    const answer = await say([q], { read: next.id, just_read: true });
    expect(answer.data.used.chats).toEqual([{ name, channel: 'whatsapp' }]);
    expect(answer.data.send).toBeNull();
    // "Now message him": a draft for that person, sent once, and only on the owner's press.
    const follow = await say([q, { from: 'agent', text: 'Nothing about the kit for 4 days.' }, { from: 'owner', text: 'message him and ask if it came' }], { read: next.id });
    expect(follow.data.send).toMatchObject({ read: next.id, name, channel: 'whatsapp' });
    const queued = async () => (await sql(`SELECT kind, source, target, parts FROM outbox WHERE target LIKE ?`, [`%${jid}%`])).data.results;
    expect(await queued()).toHaveLength(0);
    for (const again of [true, false]) expect((await api('/api/ask/send-read', { body: { read: next.id, message: follow.data.send.message } })).data.queued).toBe(again);
    const jobs = await queued();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ kind: 'reply', source: 'manual', parts: JSON.stringify([follow.data.send.message]) });
    expect(JSON.parse(jobs[0].target)).toMatchObject({ thread_external_id: `${jid}@c.us`, title: name, phone: `+${jid}` });
    // It never became a customer chat by being read.
    expect((await sql('SELECT id FROM conversations WHERE title = ?', [name])).data.results).toHaveLength(0);
    // The owner names another customer: the draft is for that customer, not for the chat that was read.
    const other = `Wilhelmina ${unique('z')}`;
    const conv = (await inbound('whatsapp', `${unique('4478')}@c.us`, [{ external_id: unique('m'), direction: 'in', body: 'hi there' }], { title: other, contact: { name: other } })).conversation_id;
    expect((await say([q, { from: 'agent', text: 'ok' }, { from: 'owner', text: `tell ${other} yes it fits` }], { read: next.id })).data.send).toMatchObject({ conversation: conv });
    await sql(`UPDATE outbox SET status = 'cancelled' WHERE target LIKE ?`, [`%${jid}%`]);
  });
});
