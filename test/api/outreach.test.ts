import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, londonDateTimeToTs, londonTime } from '../../src/lib/time';
import { api, inbound, sql, unique } from '../helpers/client';

const MIN = 60_000;
let dayOffset = 10;
let now = 0;

async function clock(t: number) {
  now = t;
  await api('/api/test/outreach-clock', { as: 'public', body: { now: t } });
}
async function ask(result?: Record<string, unknown>) {
  const res = await api('/api/agent/outreach/next', { as: 'device', body: result ? { result } : {} });
  expect(res.status).toBe(200);
  return res.data;
}
/**
 * The laptop asks for its next step `mins` later. With a result it is told to wait a little first
 * (a person does not open a page every second), then asks again 2 minutes later.
 */
async function next(result?: Record<string, unknown>, mins = 2) {
  await clock(now + mins * MIN);
  if (!result) return ask();
  const paced = await ask(result);
  expect(paced.step).toBe('wait');
  await clock(now + 2 * MIN);
  return ask();
}
const settings = (patch: Record<string, unknown>) => api('/api/outreach/settings', { method: 'PUT', body: patch });
const row = async (handle: string) => (await sql('SELECT * FROM tt_creators WHERE handle = ?', [handle])).data.results[0];
const overview = async () => (await api('/api/outreach')).data;
let uidN = 7000000000;
const vetOk = (handle: string, extra: Record<string, unknown> = {}) => ({
  step: 'vet', handle, data: true, status_code: 0, uid: String(uidN++), nickname: `Nick ${handle}`, followers: 5000, videos: 20,
  private: false, seller: false, organisation: false, message_button: true, ...extra,
});
async function addApproved(handle: string) {
  await sql(`INSERT INTO tt_creators (handle, uid, nickname, status, created_at, vetted_at, updated_at) VALUES (?, ?, ?, 'approved', ?, ?, ?)`, [handle, String(uidN++), `Nick ${handle}`, now, now, now]);
}

beforeEach(async () => {
  await sql('DELETE FROM tt_creators');
  await sql(`DELETE FROM settings WHERE key = 'state:outreach'`);
  await api('/api/agent-toggle', { body: { enabled: true } });
  await sql(`UPDATE lane_leaders SET device_id = '' WHERE lane = 'tiktok:inbox'`);
  await settings({ enabled: true, paused: false, mode: 'auto', per_day: 5, gap_minutes: 25, min_followers: 1000, max_followers: 200000, terms: ['ebike', 'e bike uk'] });
  dayOffset += 2;
  await clock(londonDateTimeToTs(addDays(londonTime(Date.now()).date, dayOffset), 11));
});

describe('creator outreach planner', () => {
  it('is off by default and waits while off', async () => {
    await sql(`DELETE FROM settings WHERE key = 'outreach'`);
    const ov = await overview();
    expect(ov.settings.enabled).toBe(false);
    expect(ov.settings.mode).toBe('auto');
    expect(ov.settings.per_day).toBe(5);
    expect(ov.settings.template).toMatch(/^Hey \{name\}, love your videos\./);
    const s = await next();
    expect(s).toMatchObject({ step: 'wait', enabled: false });
  });

  it('only works between 10:00 and 20:00 UK time', async () => {
    await clock(londonDateTimeToTs(londonTime(now).date, 8));
    expect(await next(undefined, 0)).toMatchObject({ step: 'wait', why: 'hours' });
    await clock(londonDateTimeToTs(londonTime(now).date, 20, 5));
    expect(await next(undefined, 0)).toMatchObject({ step: 'wait', why: 'hours' });
    await clock(londonDateTimeToTs(londonTime(now).date, 10, 1));
    expect((await next(undefined, 0)).step).toBe('search');
  });

  it('searches, then vets, then sends, in that order, once per creator', async () => {
    const s1 = await next();
    expect(s1).toEqual({ step: 'search', term: 'ebike' });
    const s2 = await next({ step: 'search', term: 'ebike', items: [
      { handle: 'jake.rides', video_url: 'https://www.tiktok.com/@jake.rides/video/1', caption: 'my ebike' },
      { handle: '@Mia_B', video_url: '', caption: '' },
      { handle: 'not a handle!', video_url: '', caption: '' },
    ] });
    expect(s2).toEqual({ step: 'vet', handle: 'jake.rides' });
    expect((await row('mia_b')).status).toBe('found');
    const s3 = await next(vetOk('jake.rides', { nickname: 'Jake' }));
    expect(s3.step).toBe('send');
    expect(s3.handle).toBe('jake.rides');
    expect(s3.text).toMatch(/^Hey Jake, love your videos\./);
    expect((await row('jake.rides')).status).toBe('sending');
    const s4 = await next({ step: 'send', handle: 'jake.rides', outcome: 'pending_request', text: s3.text });
    expect(s4).toEqual({ step: 'vet', handle: 'mia_b' }); // spacing holds the next send back
    const r = await row('jake.rides');
    expect(r.status).toBe('pending_request');
    expect(r.sent_text).toBe(s3.text);
    // Found again by a later search: still contacted once.
    await next({ step: 'vet', handle: 'mia_b', data: true, status_code: 10222 });
    const s5 = await next(undefined, 20);
    expect(s5.step).toBe('search');
    await next({ step: 'search', term: s5.term, items: [{ handle: 'jake.rides' }] });
    expect((await row('jake.rides')).status).toBe('pending_request');
    expect((await overview()).today).toMatchObject({ found: 2, sent: 1 });
  });

  it('keeps the gap between sends, 3 an hour and the daily cap', async () => {
    await settings({ per_day: 5, gap_minutes: 25 });
    for (const h of ['a.one', 'b.two', 'c.three']) await addApproved(h);
    const s1 = await next();
    expect(s1.step).toBe('send');
    await next({ step: 'send', handle: s1.handle, outcome: 'sent' }, 1);
    // 10 minutes later: too soon. Nothing found and no search due yet either, so it waits.
    const s2 = await next(undefined, 10);
    expect(s2.step).not.toBe('send');
    const s3 = await next(undefined, 30);
    expect(s3.step).toBe('send');
    await next({ step: 'send', handle: s3.handle, outcome: 'sent' }, 1);

    // 3 in the last hour: no fourth.
    await sql('DELETE FROM tt_creators');
    await sql(`DELETE FROM settings WHERE key = 'state:outreach'`);
    for (const m of [50, 30, 10]) await sql(`INSERT INTO tt_creators (handle, uid, status, created_at, sent_at, updated_at) VALUES (?, ?, 'sent', ?, ?, ?)`, [`h${m}`, String(uidN++), now - m * MIN, now - m * MIN, now]);
    await addApproved('d.four');
    expect((await next(undefined, 0)).step).not.toBe('send');
    expect((await next(undefined, 15)).step).toBe('send'); // the oldest is over an hour old now

    // The daily cap counts every attempt today, failed ones too.
    await sql('DELETE FROM tt_creators');
    await sql(`DELETE FROM settings WHERE key = 'state:outreach'`);
    await clock(londonDateTimeToTs(londonTime(now).date, 18));
    for (let i = 0; i < 5; i++) await sql(`INSERT INTO tt_creators (handle, uid, status, created_at, sent_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`, [`day${i}`, String(uidN++), i ? 'sent' : 'failed', now - (6 + i) * 60 * MIN, now - (6 + i) * 60 * MIN, now]);
    await addApproved('e.five');
    expect((await next(undefined, 0)).step).not.toBe('send');
    await settings({ per_day: 6 });
    expect((await next(undefined, 6)).step).toBe('send');
    expect((await settings({ per_day: 16 })).status).toBe(400);
  });

  it('vets by followers, videos, privacy, shops and the status code', async () => {
    await settings({ terms: ['ebike'] });
    const cases: [string, Record<string, unknown>, RegExp][] = [
      ['small.one', { followers: 900 }, /Only 900 followers/],
      ['big.one', { followers: 250000 }, /Too big/],
      ['few.videos', { videos: 4 }, /Fewer than 5 videos/],
      ['private.one', { private: true }, /Private/],
      ['shop.one', { seller: true }, /shop or a brand/],
      ['org.one', { organisation: true }, /shop or a brand/],
      ['gone.one', { status_code: 10202 }, /not available/],
      ['nodata.one', { data: false }, /Could not read/],
    ];
    for (const [h] of cases) await sql(`INSERT INTO tt_creators (handle, status, created_at, updated_at) VALUES (?, 'found', ?, ?)`, [h, now, now]);
    for (const [h, extra, why] of cases) {
      await next(vetOk(h, extra));
      const r = await row(h);
      expect(r.status, h).toBe('skipped');
      expect(r.reason, h).toMatch(why);
    }
    await sql(`INSERT INTO tt_creators (handle, status, created_at, updated_at) VALUES ('good.one', 'found', ?, ?)`, [now, now]);
    await next(vetOk('good.one', { followers: 1000, videos: 5 }));
    expect((await row('good.one')).status).toBe('approved');
  });

  it('never messages someone who already has a TikTok chat with us', async () => {
    const handle = unique('chat.').toLowerCase();
    await inbound('tiktok', `0:1:111:${uidN}`, [{ external_id: unique('m'), direction: 'in', body: 'hi' }], { contact: { name: 'Sam', handle } });
    await sql(`INSERT INTO tt_creators (handle, status, created_at, updated_at) VALUES (?, 'found', ?, ?)`, [handle, now, now]);
    await next(vetOk(handle));
    expect((await row(handle))).toMatchObject({ status: 'skipped', reason: 'Already talks to us' });
    // Approved before the chat started: checked again right before sending.
    const late = unique('late.').toLowerCase();
    await addApproved(late);
    const lateUid = (await row(late)).uid;
    await inbound('tiktok', `0:1:${lateUid}:222`, [{ external_id: unique('m'), direction: 'in', body: 'yo' }], { contact: { name: 'Late' } });
    const s = await next(undefined, 6);
    expect(s.step).not.toBe('send');
    expect((await row(late))).toMatchObject({ status: 'skipped', reason: 'Already talks to us' });
  });

  it('stops on a missing Message button three times in a row, and Resume starts it again', async () => {
    for (const h of ['nb.a', 'nb.b', 'nb.c']) await sql(`INSERT INTO tt_creators (handle, status, created_at, updated_at) VALUES (?, 'found', ?, ?)`, [h, now, now]);
    await next(vetOk('nb.a', { message_button: false }));
    await next(vetOk('nb.b', { message_button: false }));
    const s = await next(vetOk('nb.c', { message_button: false }));
    expect(s).toMatchObject({ step: 'wait', why: 'stopped' });
    const ov = await overview();
    expect(ov.stopped_reason).toBe('This TikTok account cannot send messages to people');
    const ev = await sql(`SELECT * FROM events WHERE type = 'outreach_stopped' ORDER BY id DESC LIMIT 1`);
    expect(ev.data.results[0].message).toMatch(/cannot send messages/);
    expect((await api('/api/outreach/resume', { body: {} })).status).toBe(200);
    expect((await overview()).stopped_reason).toBe('');
    expect((await next()).step).toBe('search');
  });

  it('stops on a TikTok warning or two failed sends in a row', async () => {
    const s1 = await next();
    await next({ step: 'search', term: s1.term, items: [], blocked: 'captcha' });
    expect((await overview()).stopped_reason).toMatch(/captcha/);
    await api('/api/outreach/resume', { body: {} });

    for (const h of ['f.one', 'f.two', 'f.three']) await addApproved(h);
    await settings({ gap_minutes: 10 });
    const a = await next();
    expect(a.step).toBe('send');
    await next({ step: 'send', handle: a.handle, outcome: 'failed', reason: 'Not delivered' }, 1);
    expect((await row(a.handle)).status).toBe('failed');
    const b = await next(undefined, 25);
    expect(b.step).toBe('send');
    expect(b.handle).not.toBe(a.handle); // a failed send is never tried again
    const after = await next({ step: 'send', handle: b.handle, outcome: 'failed' }, 1);
    expect(after).toMatchObject({ step: 'wait', why: 'stopped' });
    expect((await overview()).stopped_reason).toBe('Two messages in a row did not go');
    await api('/api/outreach/resume', { body: {} });

    // A "too fast" notice before typing: stopped, and the creator can still get the message later.
    const c = await next(undefined, 30);
    expect(c.step).toBe('send');
    await next({ step: 'send', handle: c.handle, outcome: 'not_sent', blocked: 'warning', notice: 'You are sending messages too fast' }, 1);
    expect((await overview()).stopped_reason).toMatch(/too fast/);
    expect((await row(c.handle)).status).toBe('approved');
  });

  it('asks the owner first in ask mode', async () => {
    await settings({ mode: 'ask' });
    await sql(`INSERT INTO tt_creators (handle, status, created_at, updated_at) VALUES ('ask.me', 'found', ?, ?)`, [now, now]);
    const s = await next(vetOk('ask.me'));
    expect(s.step).not.toBe('send');
    expect((await row('ask.me')).status).toBe('vetted');
    expect((await api('/api/outreach/creators/ask.me/approve', { body: {} })).status).toBe(200);
    const t = await next(undefined, 6);
    expect(t).toMatchObject({ step: 'send', handle: 'ask.me' });
    // Skip, and add by hand.
    expect((await api('/api/outreach/creators', { body: { handle: '@Hand.Added' } })).status).toBe(200);
    expect((await api('/api/outreach/creators', { body: { handle: 'hand.added' } })).status).toBe(409);
    expect((await api('/api/outreach/creators/hand.added/skip', { body: {} })).status).toBe(200);
    expect(await row('hand.added')).toMatchObject({ status: 'skipped', reason: 'Skipped by you' });
  });

  it('marks a creator who wrote back as replied', async () => {
    const handle = unique('rep.').toLowerCase();
    await sql(`INSERT INTO tt_creators (handle, uid, status, created_at, sent_at, updated_at) VALUES (?, ?, 'pending_request', ?, ?, ?)`, [handle, String(uidN++), now, now, now]);
    await inbound('tiktok', `0:1:9:${uidN++}`, [{ external_id: unique('m'), direction: 'in', body: 'im down' }], { contact: { name: 'Rep', handle } });
    const ov = await overview();
    expect(ov.creators.find((c: any) => c.handle === handle).status).toBe('replied');
    expect(ov.today.replied).toBeGreaterThanOrEqual(1);
  });

  it('waits while the agent is switched off or another laptop answers TikTok', async () => {
    await api('/api/agent-toggle', { body: { enabled: false } });
    expect(await next()).toMatchObject({ step: 'wait', enabled: false, why: 'agent_off' });
    await api('/api/agent-toggle', { body: { enabled: true } });
    await sql(`INSERT INTO lane_leaders (lane, account, account_src, device_id, epoch, since, reason, prev_device) VALUES ('tiktok:inbox', '', '', 'another-laptop', 1, 0, 'claim', '')
      ON CONFLICT(lane) DO UPDATE SET device_id = 'another-laptop'`);
    expect(await next()).toMatchObject({ step: 'wait', enabled: false, why: 'other_laptop' });
    await sql(`UPDATE lane_leaders SET device_id = '' WHERE lane = 'tiktok:inbox'`);
    expect((await next()).step).toBe('search');
  });
});
