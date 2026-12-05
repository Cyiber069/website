// TikTok comments tab (src/tiktok/comments.ts): the laptop's report and result, and the owner's screen.
import { bad, json, type Router } from '../lib/http';
import { patchSettings } from '../lib/settings';
import { checkCommentPatch, clearPause, commentSettings, commentsOverview, handleReport, handleResult } from '../tiktok/comments';

export function register(r: Router): void {
  r.post('/api/agent/comments/report', 'device', async (c) => json(await handleReport(c.env, c.device!.id, await c.body(200_000), c.now)));
  r.post('/api/agent/comments/result', 'device', async (c) => json(await handleResult(c.env, await c.body(8_000), c.now)));

  r.get('/api/comments', 'owner', async (c) => json(await commentsOverview(c.env, c.now)));
  r.put('/api/comments/settings', 'owner', async (c) => {
    let patch;
    try { patch = checkCommentPatch(await c.body(4_000)); } catch (err) { throw bad('invalid_field', (err as Error).message); }
    const next = await patchSettings(c.db, 'comments', patch);
    if (patch.enabled) await clearPause(c.db);
    return json({ ok: true, settings: commentSettings(next) });
  });
}
