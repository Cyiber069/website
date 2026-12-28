import { describe, expect, it } from 'vitest';
import { shippedMessage, thanksForEmail, thanksMessage, type ShippedOrder } from '../../src/shopify/shipped';

const order = (over: Partial<ShippedOrder> = {}): ShippedOrder => ({
  name: '#1036', email: 'a@b.com', phone: null, cancelledAt: null, shippingAddress: { firstName: 'Sam', countryCodeV2: 'GB' },
  fulfillments: [{ createdAt: '2026-12-06T10:00:00Z', trackingInfo: [{ number: '13499554792913', url: null, company: null }] }], ...over,
});
const since = Date.parse('2026-12-06T09:00:00Z');

describe('your order has shipped', () => {
  it('gives the number, DPD for the UK and the tracking page', () => {
    const t = shippedMessage(order(), since)!;
    expect(t).toContain('Hi Sam');
    expect(t).toContain('13499554792913 with DPD');
    expect(t).toContain('https://acxebikes.com/apps/parcelpanel');
    expect(t).not.toMatch(/[–—]/);
  });
  it('says nothing for old tracking, no number or a cancelled order', () => {
    expect(shippedMessage(order(), since + 3 * 3600_000)).toBeNull();
    expect(shippedMessage(order({ fulfillments: [{ createdAt: '2026-12-06T10:00:00Z', trackingInfo: [{ number: null, url: null, company: null }] }] }), since)).toBeNull();
    expect(shippedMessage(order({ cancelledAt: '2026-12-06T11:00:00Z' }), since)).toBeNull();
  });
  it('thanks a new order, with the right way to reach us on each channel', () => {
    const wa = thanksMessage(order(), 'whatsapp');
    expect(wa).toContain('Hi Sam, thank you so much for ordering with ACX Ebikes');
    expect(wa).toContain('Your order #1036 is confirmed');
    expect(wa).toContain('here on WhatsApp');
    expect(wa).toContain("only if you're comfortable");
    expect(wa).toMatch(/unboxing or review video, or even just a few pictures/);
    expect(thanksForEmail(wa)).toBe(thanksMessage(order(), 'gmail'));
    expect(thanksForEmail(wa)).not.toContain('WhatsApp');
  });
});

describe('tracking added after the parcel was marked sent', () => {
  it('still gets its message, and a delivered or old parcel does not', async () => {
    const { freshTracking } = await import('../../src/shopify/shipped');
    const since = Date.parse('2026-12-08T09:00:00Z');
    const parcel = (over: object) => order({ fulfillments: [{ createdAt: '2026-12-06T10:00:00Z', updatedAt: '2026-12-08T10:00:00Z', displayStatus: 'IN_TRANSIT', trackingInfo: [{ number: 'T1', url: null, company: null }], ...over }] });
    expect(freshTracking(parcel({}), since).map((t) => t.number)).toEqual(['T1']);
    expect(freshTracking(parcel({ displayStatus: 'DELIVERED' }), since)).toEqual([]);
    expect(freshTracking(parcel({ createdAt: '2026-11-01T10:00:00Z' }), since)).toEqual([]);
    expect(freshTracking(parcel({ updatedAt: '2026-12-07T10:00:00Z' }), since)).toEqual([]);
  });
});
