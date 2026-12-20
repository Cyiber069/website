// Website popup leads (src/sales/popup.ts), end to end: the Shopify contact form email the laptop reads,
// the WhatsApp opener queued 15 minutes after the number was left, the evening catch up, the one check up, and the chat that follows.
import { beforeAll, describe, expect, it } from 'vitest';
import { api, finish, inbound, sql, sync, unique } from '../helpers/client';

const MAILER = { title: 'ACX Ebikes (Shopify)', contact: { name: 'ACX Ebikes (Shopify)', email: 'mailer@shopify.com' }, subject: 'New customer message on 20 December 2026 at 02:23' };
// The email as Gmail shows it: every label on its own line, the value under it.
const popupEmail = (phone: string, over: { country?: string; looking?: string; ticked?: boolean } = {}) =>
  `You received a new message from your online store's contact form.\n\nCountry Code:\n${over.country ?? 'GB'}\n\nEmail:\nunlock+${phone.replace(/\D/g, '')}@acxebikes.com\n\nName:\n£30 unlock popup\n\nBody:\nNew number from the £30 unlock popup: ${phone} in\nUnited Kingdom${over.looking ? `, looking at ${over.looking}` : ''}\n\nPhone:\n${phone}\n\nCustomer Country:\nUnited Kingdom\n\nLooking At:\n${over.looking ?? ''}${over.ticked === false ? '' : '\n\nWhats App Offers:\nYes'}`;
const mail = (body: string, ts?: number) => inbound('gmail', unique('1a29'), [{ direction: 'in', body, external_id: unique('m'), ...(ts ? { ts } : {}) }], MAILER);
const tail = () => String(1000000 + Math.floor(Math.random() * 8999999));
const at = (hour: number, minute: number) => { const d = new Date(); d.setUTCHours(hour, minute, 0, 0); return d.getTime(); };
const cronAt = async (now: number) => { for (let i = 0; i < 3; i++) await api('/api/test/cron', { as: 'public', body: { now } }); };
const jobsFor = async (phone: string) => (await sql('SELECT id, channel, parts, not_before FROM outbox WHERE ref_id = ?', [`lead:${phone}`])).data.results;

beforeAll(async () => {
  await sql('DELETE FROM popup_leads');
  await sql(`DELETE FROM settings WHERE key = 'state:popup_run_date'`);
});

describe('website popup leads', () => {
  it('keeps the numbers from the popup emails and sends them nothing: the owner messages them by hand', async () => {
    const ticked = `+4477${tail()}0`.slice(0, 13);
    const unticked = `+4477${tail()}1`.slice(0, 13);
    const chatting = `+4477${tail()}2`.slice(0, 13);
    // The laptop reads four Shopify emails: a ticked number typed the local way, an unticked one, a customer
    // already in a WhatsApp chat, and an ordinary contact form. None becomes a chat and none is answered.
    const first = await mail(popupEmail(`0${ticked.slice(3)}`, { looking: 'Bundles' }));
    expect(first.reason).toBe('not_a_customer');
    expect(first.conversation_id).toBeNull();
    expect(first.jobs).toHaveLength(0);
    await mail(popupEmail(unticked, { ticked: false }));
    await mail(popupEmail(chatting));
    await mail(`You received a new message from your online store's contact form.\n\nCountry Code:\nGB\n\nName:\nSam\n\nEmail:\nsam@example.com\n\nPhone:\n07700900123\n\nBody:\nWhere is my order?`);
    await inbound('whatsapp', `${chatting.slice(1)}@c.us`, [{ direction: 'in', body: 'hi', external_id: unique('w') }], { contact: { name: 'Old chat', phone: chatting } });
    const leads = (await sql('SELECT phone, consent, looking_at, status FROM popup_leads ORDER BY phone')).data.results;
    expect(leads.map((l: any) => l.phone).sort()).toEqual([ticked, unticked, chatting].sort());
    expect(leads.find((l: any) => l.phone === ticked)).toMatchObject({ consent: 1, looking_at: 'Bundles', status: 'new' });
    expect(leads.find((l: any) => l.phone === unticked).consent).toBe(0);
    expect((await sql(`SELECT COUNT(*) AS n FROM contacts WHERE email = 'mailer@shopify.com'`)).data.results[0].n).toBe(0);

    // The owner messages them by hand now: no opener at 16 minutes, none in the evening run either.
    const t0 = Date.now();
    await cronAt(t0 + 16 * 60_000);
    await cronAt(at(18, 30) > t0 ? at(18, 30) : at(18, 30) + 86_400_000);
    for (const phone of [ticked, unticked, chatting]) expect(await jobsFor(phone)).toHaveLength(0);
    expect((await sql('SELECT status FROM popup_leads WHERE phone = ?', [ticked])).data.results[0].status).toBe('new');
    // ACX Details lists the ticked number for the owner.
    expect((await api('/api/ask', { body: { messages: [{ from: 'owner', text: 'How is today going?' }], images: [] } })).status).toBe(200);
  });

  it('checks in once after 14 days of silence with a number the agent messaged before', async () => {
    await sql(`DELETE FROM settings WHERE key = 'state:popup_run_date'`);
    const late = `+4477${tail()}3`.slice(0, 13);
    const day = at(18, 5) > Date.now() ? at(18, 5) : at(18, 5) + 86_400_000;
    await mail(popupEmail(late));
    // An opener from before the change, as the old run queued it. It is sent and they never answer.
    const opener = unique('o');
    await sql(`INSERT INTO outbox (id, channel, kind, target, parts, source, ref_id, created_at) VALUES (?, 'whatsapp', 'new_chat', ?, ?, 'manual', ?, ?)`,
      [opener, JSON.stringify({ thread_external_id: null, title: null, phone: late, email: null, handle: null, subject: null }), JSON.stringify(['Good day, this is ACX Ebikes']), `lead:${late}`, Date.now()]);
    await sql(`UPDATE popup_leads SET status = 'queued', queued_at = ? WHERE phone = ?`, [Date.now(), late]);
    const job = ((await sync(['whatsapp'])).data.jobs as { id: string }[]).find((j) => j.id === opener);
    expect((await finish(job!.id, { status: 'sent', sent_external_ids: [unique('open')] })).status).toBe(200);
    const checkups = async () => (await sql('SELECT parts FROM outbox WHERE ref_id = ?', [`checkup:${late}`])).data.results;
    const eveningAgain = async (daysAgo: number) => {
      await sql('UPDATE popup_leads SET queued_at = ? WHERE phone = ?', [day - daysAgo * 86_400_000, late]);
      await sql(`DELETE FROM settings WHERE key = 'state:popup_run_date'`);
      await cronAt(day);
    };
    await eveningAgain(13);
    expect(await checkups()).toHaveLength(0);
    await eveningAgain(15);
    expect(await checkups()).toHaveLength(1);
    expect((await checkups())[0].parts).toContain('Just checking in');
    expect((await sql('SELECT status FROM popup_leads WHERE phone = ?', [late])).data.results[0].status).toBe('checked');
    await eveningAgain(30);
    expect(await checkups()).toHaveLength(1);
  });
});
