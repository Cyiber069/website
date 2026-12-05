// TikTok creator outreach (src/tiktok/outreach.ts): the laptop's step by step loop and the owner's screen.
import { HttpError, bad, json, type Router } from '../lib/http';
import { run } from '../lib/db';
import { patchSettings, setState } from '../lib/settings';
import { checkOutreachPatch, normHandle, outreachNext, outreachNow, outreachOverview, resumeOutreach } from '../tiktok/outreach';

export function register(r: Router): void {
  r.post('/api/agent/outreach/next', 'device', async (c) => {
    const body = await c.body<{ result?: unknown }>(64_000);
    return json(await outreachNext(c.env, c.device!.id, body, c.now));
  });

  r.get('/api/outreach', 'owner', async (c) => json(await outreachOverview(c.env, c.now)));

  r.put('/api/outreach/settings', 'owner', async (c) => {
    const body = await c.body<Record<string, unknown>>(8_000);
    let patch;
    try { patch = checkOutreachPatch(body); } catch (err) { throw bad('invalid_field', (err as Error).message); }
    return json({ ok: true, settings: await patchSettings(c.db, 'outreach', patch) });
  });

  r.post('/api/outreach/pause', 'owner', async (c) => json({ ok: true, settings: await patchSettings(c.db, 'outreach', { paused: true }) }));

  // Resume clears a stop too: the owner has looked at what TikTok said.
  r.post('/api/outreach/resume', 'owner', async (c) => {
    await resumeOutreach(c.db);
    return json({ ok: true, settings: await patchSettings(c.db, 'outreach', { paused: false }) });
  });

  r.post('/api/outreach/creators', 'owner', async (c) => {
    const body = await c.body<{ handle?: unknown }>();
    const handle = normHandle(body.handle);
    if (!handle) throw bad('invalid_field', 'That does not look like a TikTok name. Use the part after the @');
    const now = await outreachNow(c.env, c.now);
    const added = await run(c.db, `INSERT OR IGNORE INTO tt_creators (handle, status, created_at, updated_at) VALUES (?, 'found', ?, ?)`, handle, now, now);
    if (!added) throw new HttpError(409, 'exists', 'Already on the list');
    return json({ ok: true, handle });
  });

  r.post('/api/outreach/creators/:handle/:action', 'owner', async (c) => {
    const handle = normHandle(c.params.handle);
    const action = c.params.action;
    if (action !== 'approve' && action !== 'skip') throw new HttpError(404, 'not_found');
    const now = await outreachNow(c.env, c.now);
    const changed = action === 'approve'
      ? await run(c.db, `UPDATE tt_creators SET status = 'approved', updated_at = ? WHERE handle = ? AND status = 'vetted'`, now, handle)
      : await run(c.db, `UPDATE tt_creators SET status = 'skipped', reason = 'Skipped by you', updated_at = ? WHERE handle = ? AND status IN ('found', 'vetted', 'approved')`, now, handle);
    if (!changed) throw new HttpError(409, 'too_late', 'That creator has moved on already. Refresh the list');
    return json({ ok: true });
  });

  // Test only: the clock the outreach planner reads. Refused unless ACX_TEST_MODE=1.
  r.post('/api/test/outreach-clock', 'public', async (c) => {
    if (c.env.ACX_TEST_MODE !== '1') throw new HttpError(404, 'not_found', 'No such endpoint');
    const body = await c.body<{ now?: unknown }>();
    await setState(c.db, 'test_outreach_now', typeof body.now === 'number' && Number.isFinite(body.now) ? body.now : null);
    return json({ ok: true });
  });
}
