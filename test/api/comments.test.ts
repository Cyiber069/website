import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, sql } from '../helpers/client';

// TikTok comments tab (src/tiktok/comments.ts). The mock brain sorts comments by simple word rules
// (src/brain/free.ts MOCK_KIND) and answers every question with the "message us" pointer.
let n = 0;
const cid = () => `${Date.now()}${String(n++).padStart(4, '0')}`;
const comment = (text: string, extra: Record<string, unknown> = {}) => ({ id: cid(), handle: `user${n}`, text, video_id: '7400000000000000001', video_caption: 'ACX kit fitted to a Carrera', created_at: Date.now() - 60_000, ...extra });
const report = (comments: unknown[], state = 'ready') => api('/api/agent/comments/report', { as: 'device', body: { state, comments } });
const result = (comment_id: string, status: string, detail = '') => api('/api/agent/comments/result', { as: 'device', body: { comment_id, status, detail } });
const row = async (id: string) => (await sql('SELECT * FROM tt_comments WHERE id = ?', [id])).data.results[0];
const setComments = (body: Record<string, unknown>) => api('/api/comments/settings', { method: 'PUT', body });
const chitChat = (k: number) => Array.from({ length: k }, (_, i) => comment(['lol', 'first', 'ok', 'hmm'][i % 4]!));
/** Move the last reply back in time, past the 2 minute gap. */
const pastGap = () => sql("UPDATE tt_comments SET acted_at = acted_at - 180000 WHERE acted_at IS NOT NULL");

beforeAll(async () => {
  await api('/api/agent-toggle', { body: { enabled: true } });
  await sql('DELETE FROM tt_comments');
  await sql(`UPDATE lane_leaders SET device_id = '' WHERE lane = 'tiktok:inbox'`);
});
afterAll(async () => {
  await setComments({ enabled: false, max_share: 0.15, max_per_hour: 6, max_per_day: 40 });
  await sql('DELETE FROM tt_comments');
});

describe('TikTok comments', () => {
  it('is off by default: nothing is stored or posted', async () => {
    const view = await api('/api/comments');
    expect(view.status).toBe(200);
    expect(view.data.settings).toEqual({ enabled: false, max_share: 0.15, max_per_hour: 6, max_per_day: 40 });
    const q = comment('where did you get this from?');
    const res = await report([q]);
    expect(res.data).toMatchObject({ enabled: false, job: null });
    expect(res.data.next_ms).toBeGreaterThan(60_000);
    expect(await row(q.id)).toBeUndefined();
  });

  it('answers a question, never praise, chit chat or our own comments, and records the result', async () => {
    await setComments({ enabled: true });
    const q = comment('where did you get this from?');
    const own = comment('Thanks all! where is this from? link in bio', { own: true });
    const praise = comment('love this bike');
    const res = await report([q, own, praise, ...chitChat(3)]);
    expect(res.data.enabled).toBe(true);
    expect(res.data.next_ms).toBeGreaterThanOrEqual(60_000);
    expect(res.data.next_ms).toBeLessThanOrEqual(90_000);
    expect(res.data.job).toMatchObject({ comment_id: q.id, text: q.text });
    expect(res.data.job.reply.length).toBeLessThanOrEqual(150);
    expect(res.data.job.reply).not.toMatch(/https?:|www\.|\.com|@|#|[–—]/);
    expect(await row(q.id)).toMatchObject({ status: 'queued', kind: 'question', needs_reply: 1 });
    expect(await row(own.id)).toMatchObject({ status: 'skipped', reason: 'own' });
    expect(await row(praise.id)).toMatchObject({ status: 'skipped', kind: 'praise' });

    // One reply out at a time: the next pass gets nothing while it is open.
    expect((await report([q, praise])).data.job).toBeNull();
    expect((await result(q.id, 'posted')).data.ok).toBe(true);
    expect(await row(q.id)).toMatchObject({ status: 'posted' });
    // A result is final: a later one changes nothing.
    expect((await result(q.id, 'failed')).data.ok).toBe(false);
    expect(await row(q.id)).toMatchObject({ status: 'posted' });
  });

  it('keeps replies at or under 15% of the comments seen in 24 hours', async () => {
    // 5 seen so far (not counting our own), 1 reply: the share allows 1.
    await pastGap();
    const q2 = comment('does it fit a 26 inch wheel?');
    let res = await report([q2]);
    expect(res.data.job).toBeNull();
    expect(await row(q2.id)).toMatchObject({ status: 'seen', needs_reply: 1 });
    const view = await api('/api/comments');
    expect(view.data.last_24h).toMatchObject({ seen: 6, replies: 1, limit: 'share' });
    // 14 seen: 15% of 14 is 2.1, so a second reply is allowed.
    res = await report([q2, ...chitChat(8)]);
    expect(res.data.job?.comment_id).toBe(q2.id);
    await result(q2.id, 'posted');
  });

  it('keeps to the 2 minute gap and the hourly and daily caps', async () => {
    await report(chitChat(20)); // plenty of room in the share
    const q3 = comment('how much is the kit?');
    expect((await report([q3])).data.job).toBeNull(); // the last reply was under 2 minutes ago
    await pastGap();
    await setComments({ max_per_hour: 2 });
    expect((await report([q3])).data.job).toBeNull();
    expect((await api('/api/comments')).data.last_24h.limit).toBe('hour_cap');
    await setComments({ max_per_hour: 6, max_per_day: 2 });
    expect((await report([q3])).data.job).toBeNull();
    expect((await api('/api/comments')).data.last_24h.limit).toBe('day_cap');
    await setComments({ max_per_day: 40 });
    expect((await report([q3])).data.job?.comment_id).toBe(q3.id);
    // A failed post gives its place back and is never tried again.
    await result(q3.id, 'failed', 'reply_box_missing');
    expect(await row(q3.id)).toMatchObject({ status: 'failed', acted_at: null, reason: 'reply_box_missing' });
    expect((await report([q3])).data.job).toBeNull();
  });

  it('skips complaints, comments we already answered and replies that fail the checks', async () => {
    await pastGap();
    const complaint = comment('my kit never arrived');
    const answered = comment('where is this from?', { replied: true });
    const linky = comment('mocklink where can i get one');
    await report([complaint, answered, linky]);
    expect(await row(complaint.id)).toMatchObject({ status: 'skipped', reason: 'complaint' });
    expect(await row(answered.id)).toMatchObject({ status: 'skipped', reason: 'already_replied' });
    expect(await row(linky.id)).toMatchObject({ status: 'skipped', reason: 'reply_link' });
  });

  it('rests for 24 hours after a TikTok warning, until the owner switches it on again', async () => {
    await pastGap();
    const q = comment('is this road legal?');
    expect((await report([q], 'blocked')).data.job).toBeNull();
    let view = await api('/api/comments');
    expect(view.data.tab).toMatchObject({ state: 'blocked', paused: true });
    expect((await report([q])).data.job).toBeNull();
    await setComments({ enabled: true });
    view = await api('/api/comments');
    expect(view.data.tab.paused).toBe(false);
    expect((await report([q])).data.job?.comment_id).toBe(q.id);
    await result(q.id, 'unclear', 'no_confirmation');
    expect(await row(q.id)).toMatchObject({ status: 'unclear' });
  });

  it('lists recent comments and today for the dashboard', async () => {
    const view = await api('/api/comments');
    expect(view.data.today.seen).toBeGreaterThan(20);
    expect(view.data.today.replied).toBe(2);
    expect(view.data.comments.length).toBeGreaterThan(10);
    expect(view.data.comments[0]).toHaveProperty('reason');
    expect((await setComments({ max_share: 2 })).status).toBe(400);
  });

  it('leaves the comments to the laptop that answers the TikTok inbox', async () => {
    await sql(`INSERT INTO lane_leaders (lane, account, account_src, device_id, epoch, since, reason, prev_device) VALUES ('tiktok:inbox', '', '', 'another-laptop', 1, 0, 'claim', '')
      ON CONFLICT(lane) DO UPDATE SET device_id = 'another-laptop'`);
    expect((await report([comment('how much is the kit?')])).data).toMatchObject({ enabled: false, job: null });
    await sql(`UPDATE lane_leaders SET device_id = '' WHERE lane = 'tiktok:inbox'`);
    expect((await report([])).data.enabled).toBe(true);
  });
});
