// Owner facing API for the Sales screen (the funnel, hot leads, follow up counts, settings) and the Not ordering
// screen (what is stopping each customer, the owner's yes or no, the private profit margins).
import { logEvent } from '../lib/events';
import { HttpError, bad, bool, json, str, type Router } from '../lib/http';
import { patchSettings } from '../lib/settings';
import { extractText } from '../kb';
import { answerBlocker, blockersView } from '../sales/blockers';
import { addMargins, clearMargins } from '../sales/margins';
import { uploaded } from './kb';
import { checkSalesPatch, salesOverview, salesSettings, salesTick } from '../sales';

export function register(r: Router): void {
  r.get('/api/sales', 'owner', async (c) => json(await salesOverview(c.env, c.now)));

  r.put('/api/sales/settings', 'owner', async (c) => {
    const body = await c.body<Record<string, unknown>>(4_000);
    let patch;
    try { patch = checkSalesPatch(body); } catch (err) { throw bad('invalid_field', (err as Error).message); }
    const next = await patchSettings(c.db, 'sales', patch);
    return json({ ok: true, settings: salesSettings({ sales: next }) });
  });

  r.get('/api/blockers', 'owner', async (c) => json(await blockersView(c.env, c.now)));

  r.post('/api/blockers/:id/answer', 'owner', async (c) => {
    const body = await c.body<Record<string, unknown>>(2_000);
    if (typeof body.yes !== 'boolean') throw bad('missing_field', 'yes must be true or false', { field: 'yes' });
    const off = body.off === undefined || body.off === null ? null : Number(body.off);
    return json({ ok: true, ...(await answerBlocker(c.env, c.params.id!, { yes: body.yes, off, sure: bool(body.sure, false) }, c.now)) });
  });

  // The profit margins: a file, or pasted text as JSON. The numbers stay in this database.
  r.post('/api/margins', 'owner', async (c) => {
    let text: string;
    if ((c.req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
      const { file, name } = await uploaded(c);
      text = (await extractText(c.env, { name, type: file.type, bytes: await file.arrayBuffer() })).text;
    } else text = str((await c.body<Record<string, unknown>>(200_000)).text, 'text', { max: 100_000 });
    const margins = await addMargins(c.env, text);
    await logEvent(c.db, { type: 'margins', message: `Profit margins read for ${margins.length} products` });
    return json({ margins });
  });

  r.delete('/api/margins', 'owner', async (c) => { await clearMargins(c.db); return json({ ok: true }); });

  // Test only: run the follow up job now, optionally at a given time. Refused unless ACX_TEST_MODE=1.
  r.post('/api/test/sales-tick', 'public', async (c) => {
    if (c.env.ACX_TEST_MODE !== '1') throw new HttpError(404, 'not_found', 'No such endpoint');
    const body = await c.body<{ now?: unknown }>();
    const now = typeof body.now === 'number' && Number.isFinite(body.now) ? body.now : Date.now();
    return json(await salesTick(c.env, now));
  });
}
