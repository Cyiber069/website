import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, sql, unique } from '../helpers/client';

// Every name and number here is made up (UK 07700 900xxx is reserved for fiction).
const HOUR = 3_600_000;
const report = (body: Record<string, unknown>) => api('/api/agent/paxora', { as: 'device', body });
const rows = async () => (await sql(`SELECT * FROM checkouts WHERE source = 'paxora' ORDER BY first_seen_at ASC, id ASC`)).data.results;
const person = (over: Record<string, unknown> = {}) => ({
  name: 'Sam Rider', first_name: 'Sam', email: `${unique('p')}@example.com`, phone: '+44 7700 900401', country: 'GB', total: '1299.00', currency: 'GBP',
  items: [{ title: 'ACX 3000W Bundle', quantity: 1 }], link: '', started: Date.now() - 3 * HOUR, completed: false, ...over,
});

beforeAll(async () => {
  const londonHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  await api('/api/settings/recovery', { method: 'PUT', body: { enabled: true, send_hour_london: (londonHour + 12) % 24, spacing_seconds: [120, 120], daily_cap: 10, personalize: false } });
  await api('/api/agent-toggle', { body: { enabled: true } });
  await api('/api/settings/channels', { method: 'PUT', body: { whatsapp: { mode: 'auto' } } });
  await sql('DELETE FROM checkouts');
  await sql(`DELETE FROM settings WHERE key = 'state:paxora'`);
});

afterAll(async () => {
  await sql(`DELETE FROM outbox WHERE source = 'recovery'`);
  await sql('DELETE FROM checkouts');
  await sql('DELETE FROM recovery_runs');
  await sql(`DELETE FROM settings WHERE key = 'state:paxora'`);
  await api('/api/recovery/template', { method: 'PUT', body: { text: '', approved: false } });
});

describe('Paxora checkouts from the laptop', () => {
  it('needs a paired laptop and tells it which shop to read', async () => {
    expect((await api('/api/agent/paxora', { as: 'public', body: { state: 'hello' } })).status).toBe(401);
    const hello = await report({ state: 'hello' });
    expect(hello.data.enabled).toBe(true);
    expect(hello.data.shop.names).toContain('acxebikes.com');
    expect(await rows()).toHaveLength(0);
  });

  it('shows the owner why nothing was read, with a report that can be copied', async () => {
    await report({ state: 'logged_out', detail: 'Paxora asks to sign in', shape: { path: '/login', nav: [] } });
    const view = (await api('/api/recovery')).data;
    expect(view.paxora.line).toContain('sign in on the Paxora tab');
    expect(JSON.parse(view.paxora.report).shape.path).toBe('/login');
  });

  it('an empty first read does not open the door to the backlog', async () => {
    expect((await report({ state: 'ready', people: [] })).data.found).toBe(0);
    await report({ state: 'ready', people: [person({ name: 'Late Backlog', first_name: 'Late', phone: '07700 900410', email: '', started: 0 })] });
    expect((await rows())[0].created_at_shop).toBeLessThan(Date.now() - 30 * 24 * HOUR);
    await sql('DELETE FROM checkouts');
    await sql(`DELETE FROM settings WHERE key = 'state:paxora'`);
  });

  it('keeps the old backlog quiet on the first read and saves who is new by full name', async () => {
    const first = await report({ state: 'ready', people: [
      person({ name: 'Old Backlog', first_name: 'Old', phone: '07700 900402', started: 0 }),
      person(),
      person({ name: 'Email Only', first_name: 'Email', phone: '' }),
      person({ name: 'Other Shop', phone: '+44 7700 900403', items: [{ title: 'Silk scarf', quantity: 1 }] }),
      person({ name: '+44 7700 900404', first_name: '', phone: '+44 7700 900404', link: 'https://acxebikes.com/cart' }),
      { name: 'Nobody', phone: '12', email: 'not an email' },
    ] });
    expect(first.data).toMatchObject({ found: 4, added: 4 });
    expect((await api('/api/recovery')).data.paxora.line).toContain('1 from another shop left out. 1 already on the list had no date');
    const saved = await rows();
    expect(saved.map((r: any) => [r.name, r.phone_e164, r.status])).toEqual(expect.arrayContaining([
      ['Old Backlog', '+447700900402', 'new'], ['Sam Rider', '+447700900401', 'new'], ['Email Only', null, 'new'], ['', '+447700900404', 'new'],
    ]));
    // The backlog person is stored as started long ago, so the run's own "too old" rule keeps them out for good.
    expect(saved.find((r: any) => r.name === 'Old Backlog').created_at_shop).toBeLessThan(Date.now() - 30 * 24 * HOUR);
    expect((await api('/api/recovery')).data.eligible.map((e: any) => e.first_name)).not.toContain('Old');
    expect(saved.find((r: any) => r.phone_e164 === '+447700900404').recovery_url).toBeNull(); // the shop's own address is nobody's link
    // The same people on the next read are the same rows, and a new person with no date is new now.
    const again = await report({ state: 'ready', people: [person(), person({ name: 'New Face', first_name: 'New', phone: '07700 900405', email: '', started: 0 })] });
    expect(again.data).toMatchObject({ found: 2, added: 1 });
    expect(await rows()).toHaveLength(5);
    expect((await rows()).find((r: any) => r.name === 'New Face').created_at_shop).toBeNull(); // new now: the laptop was watching
    // Two people whose links differ only after the question mark stay two people, and a dashboard address is nobody's link.
    await report({ state: 'ready', people: [
      person({ name: 'Link One', phone: '07700 900406', email: '', link: 'https://pay.example/recover?c=AAAAAAAA1' }),
      person({ name: 'Link Two', phone: '07700 900407', email: '', link: 'https://pay.example/recover?c=BBBBBBBB2' }),
      person({ name: 'Dash Link', phone: '07700 900408', email: '', link: 'https://app.paxora.io/dashboard/recovery/co_aaaa1111' }),
    ] });
    const linked = (await rows()).filter((r: any) => /Link/.test(r.name));
    expect(linked.map((r: any) => [r.name, r.phone_e164])).toEqual(expect.arrayContaining([['Link One', '+447700900406'], ['Link Two', '+447700900407'], ['Dash Link', '+447700900408']]));
    expect(linked.find((r: any) => r.name === 'Dash Link').recovery_url).toBeNull();
    await sql(`DELETE FROM checkouts WHERE name LIKE '%Link%'`);
    // Someone already messaged who leaves a NEW checkout weeks later (a later date on the page) gets a row of their own.
    await sql(`UPDATE checkouts SET status = 'messaged', created_at_shop = ? WHERE name = 'Sam Rider'`, [Date.now() - 40 * 24 * HOUR]);
    expect((await report({ state: 'ready', people: [person()] })).data.added).toBe(1);
    expect((await rows()).filter((r: any) => r.name === 'Sam Rider').map((r: any) => r.status).sort()).toEqual(['messaged', 'new']);
    expect((await report({ state: 'ready', people: [person()] })).data.added).toBe(0); // and from then on it is that one row
    // The laptop was closed overnight: a new person with no date counts from the last good read, not as old backlog.
    await sql(`UPDATE settings SET value = json_set(value, '$.ok_at', ?) WHERE key = 'state:paxora'`, [Date.now() - 13 * HOUR]);
    await report({ state: 'ready', people: [person({ name: 'Night Owl', first_name: 'Night', phone: '07700 900409', email: '', started: 0 })] });
    const owl = (await rows()).find((r: any) => r.name === 'Night Owl').created_at_shop;
    expect(owl).toBeGreaterThan(Date.now() - 14 * HOUR);
    expect(owl).toBeLessThan(Date.now() - 12 * HOUR);
    await sql(`DELETE FROM checkouts WHERE name = 'Night Owl' OR (name = 'Sam Rider' AND status = 'messaged')`);
    // Someone on the list for longer than two weeks is still the same row, not a new person.
    await sql(`UPDATE checkouts SET first_seen_at = ? WHERE name = 'New Face'`, [Date.now() - 20 * 24 * HOUR]);
    expect((await report({ state: 'ready', people: [person({ name: 'New Face', first_name: 'New', phone: '07700 900405', email: '', started: 0 })] })).data.added).toBe(0);
    await sql(`UPDATE checkouts SET first_seen_at = ? WHERE name = 'New Face'`, [Date.now()]);
    const view = (await api('/api/recovery')).data;
    expect(view.paxora.line).toContain('Paxora: 1 unfinished checkout read');
    expect(view.skipped.find((s: any) => s.first_name === 'Email').code).toBe('paxora_email');
  });

  it('sends the reminder by WhatsApp only, two minutes apart, to the full name', async () => {
    await sql(`UPDATE checkouts SET first_seen_at = ?, created_at_shop = COALESCE(created_at_shop, ?) WHERE source = 'paxora' AND status = 'new'`, [Date.now() - 3 * HOUR, Date.now() - 3 * HOUR]);
    const ok = await api('/api/recovery/template', { method: 'PUT', body: { text: 'Hey {first_name}, was something holding you back on {product}?', approved: true, consent_mode: 'all' } });
    expect(ok.data.blocked_by).toBeNull();
    // The owner already reminded one of them by hand from a list in ACX Details: the run leaves that one out.
    await sql(`INSERT INTO outbox (id, channel, kind, source, ref_id, target, parts, status, not_before, created_at) VALUES ('ob_hand_px', 'whatsapp', 'new_chat', 'manual', 'asklist:t:0', ?, '["hi"]', 'sent', ?, ?)`,
      [JSON.stringify({ phone: '+447700900404' }), Date.now(), Date.now()]);
    expect((await api('/api/recovery')).data.skipped.filter((s: any) => s.code === 'cooldown')).toHaveLength(1);
    expect((await api('/api/recovery')).data.eligible).toHaveLength(2);
    await sql(`DELETE FROM outbox WHERE id = 'ob_hand_px'`);
    const run = (await api('/api/recovery/run', { body: { dry_run: false } })).data.run;
    expect(run.queued).toBe(3);
    const jobs = (await sql(`SELECT * FROM outbox WHERE source = 'recovery' ORDER BY not_before ASC`)).data.results;
    expect(jobs.map((j: any) => j.channel)).toEqual(['whatsapp', 'whatsapp', 'whatsapp']); // Paxora emails them itself
    expect(jobs.map((j: any) => JSON.parse(j.target).title)).toEqual(expect.arrayContaining(['Sam Rider', 'New Face']));
    expect(jobs[1].not_before - jobs[0].not_before).toBe(120_000);
    expect(jobs[2].not_before - jobs[1].not_before).toBe(120_000);
  });

  it('marks someone Paxora shows as paid and never chases a buyer', async () => {
    await report({ state: 'ready', people: [person({ completed: true })] });
    const sam = (await rows()).find((r: any) => r.name === 'Sam Rider');
    expect(sam.status).toBe('recovered');
    expect((await sql('SELECT status FROM outbox WHERE id = ?', [sam.outbox_id])).data.results[0].status).toBe('cancelled');
  });

  it('asking ACX Details about the reminders puts the approval one press away, and only while it is missing', async () => {
    const ask = async () => (await api<any>('/api/ask', { body: { messages: [{ from: 'owner', text: 'Was abandoned checkout numbers done?' }] } })).data;
    expect((await ask()).approve).toBeNull(); // approved and live: nothing to press
    await api('/api/recovery/template', { method: 'PUT', body: { text: '', approved: false } });
    const waiting = await ask();
    expect(waiting.approve.text).toContain('Was something holding you back?'); // the suggestion, never sent before a yes
    expect((await api<any>('/api/ask', { body: { messages: [{ from: 'owner', text: 'how is today going' }] } })).data.approve).toBeNull();
    // The press on the card is the owner's own approval through the same door as the Recovery screen.
    expect((await api<any>('/api/recovery/template', { method: 'PUT', body: { text: waiting.approve.text, approved: true, consent_mode: 'all' } })).data.blocked_by).toBeNull();
    expect((await ask()).approve).toBeNull();
  });
});
