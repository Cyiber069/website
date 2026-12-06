import { afterAll, describe, expect, it } from 'vitest';
import { api, sql } from '../helpers/client';
import { codeAskedFor } from '../../src/discounts';

// Ask the agent (src/routes/ask.ts): the owner's own chat on the dashboard. Mock brain, Shopify stood in by test_fake_shopify.
const fakeShopify = (mode: string | null) => mode
  ? sql(`INSERT INTO settings (key, value, updated_at) VALUES ('state:test_fake_shopify', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`, [JSON.stringify(mode), Date.now()])
  : sql(`DELETE FROM settings WHERE key = 'state:test_fake_shopify'`);
const ask = (text: string, images: unknown[] = []) => api('/api/ask', { body: { messages: [{ from: 'owner', text }], images } });
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

afterAll(() => fakeShopify(null));

describe('Ask the agent', () => {
  it('answers a question and takes pictures', async () => {
    const res = await ask('what do I say to this customer', [{ media_type: 'image/png', data: PIXEL }]);
    expect(res.status).toBe(200);
    expect(res.data.reply).toMatch(/what do I say.*1 pictures/);
    expect(res.data.made).toBeNull();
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

  it('refuses a broken picture and an empty question', async () => {
    expect((await ask('hi', [{ media_type: 'image/gif', data: PIXEL }])).status).toBe(400);
    expect((await ask('   ')).status).toBe(400);
  });
});
