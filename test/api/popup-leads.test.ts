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
  it('keeps the numbers from the popup emails, messages only the ticked ones 15 minutes later, and the agent answers when they write back', async () => {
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

    // Nothing goes out in the first 15 minutes. Then the opener is queued, at any hour of the day.
    const t0 = Date.now();
    await cronAt(t0 + 10 * 60_000);
    expect(await jobsFor(ticked)).toHaveLength(0);
    await cronAt(t0 + 16 * 60_000);
    const jobs = await jobsFor(ticked);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].channel).toBe('whatsapp');
    expect(jobs[0].parts).toContain('Good day, this is ACX Ebikes');
    expect(jobs[0].parts).toContain('looking at our bundles');
    expect(jobs[0].parts).toContain('ACX27');
    // The popup says "We only message you if you tick the box", and an open chat is left alone.
    expect(await jobsFor(unticked)).toHaveLength(0);
    expect(await jobsFor(chatting)).toHaveLength(0);
    expect((await sql('SELECT status, skip_reason FROM popup_leads WHERE phone = ?', [chatting])).data.results[0]).toMatchObject({ status: 'skipped', skip_reason: 'already_chatting' });
    // Never twice: a later minute and the same number left on the popup again queue nothing more.
    await mail(popupEmail(ticked, { looking: 'Bundles' }));
    await cronAt(t0 + 40 * 60_000);
    expect(await jobsFor(ticked)).toHaveLength(1);

    // The laptop sends it, and the chat knows why we wrote first.
    await sql('UPDATE outbox SET not_before = 0, expires_at = NULL WHERE id = ?', [jobs[0].id]);
    const job = ((await sync(['whatsapp'])).data.jobs as { id: string; target: { phone: string } }[]).find((j) => j.id === jobs[0].id);
    expect(job?.target.phone).toBe(ticked);
    expect((await finish(job!.id, { status: 'sent', sent_external_ids: ['open-1'] })).status).toBe(200);
    const conv = (await sql('SELECT id, context_notes FROM conversations WHERE id = (SELECT conversation_id FROM outbox WHERE id = ?)', [job!.id])).data.results[0];
    expect(conv.context_notes).toContain('website');
    expect(conv.context_notes).toContain('ACX27');
    // The evening run does not message them again either.
    await cronAt(at(18, 30));
    expect(await jobsFor(ticked)).toHaveLength(1);
    // They write back: the agent answers (our own opener is not taken for the owner replying by hand).
    const reply = await inbound('whatsapp', `${ticked.slice(1)}@c.us`, [
      { direction: 'out', body: JSON.parse(jobs[0].parts)[0], external_id: 'open-1' },
      { direction: 'in', body: 'when is shipping expected', external_id: unique('w') },
    ], { contact: { name: 'Lead', phone: ticked } });
    expect(reply.conversation_id).toBe(conv.id);
    expect(reply.reason).not.toBe('human_takeover');
    expect(reply.jobs.length).toBeGreaterThan(0);
  });

  it('holds a number it first sees hours late for the evening run, and checks in once after 14 days of silence', async () => {
    await sql(`DELETE FROM settings WHERE key = 'state:popup_run_date'`);
    const late = `+4477${tail()}3`.slice(0, 13);
    // The laptop was off: the email is three hours old when it is read. No message in the night, it waits for 18:00 UTC.
    const day = at(18, 5) > Date.now() ? at(18, 5) : at(18, 5) + 86_400_000;
    await mail(popupEmail(late), Date.now() - 3 * 3_600_000);
    await cronAt(day - 2 * 3_600_000);
    expect(await jobsFor(late)).toHaveLength(0);
    await cronAt(day);
    const jobs = await jobsFor(late);
    expect(jobs).toHaveLength(1);
    // It is sent and they never answer. 13 days later nothing, 14 days later one check up, and after that nothing ever.
    await sql('UPDATE outbox SET not_before = 0, expires_at = NULL WHERE id = ?', [jobs[0].id]);
    const job = ((await sync(['whatsapp'])).data.jobs as { id: string }[]).find((j) => j.id === jobs[0].id);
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
