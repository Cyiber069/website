import { describe, expect, it } from 'vitest';
import { asksAboutOrder, describeOrder, orderNumberIn, ukStock, workingDaysBetween, ownsOrder } from '../../src/shopify/orders';

const DAY = 86_400_000;
const order = (o: Partial<Parameters<typeof describeOrder>[0]> = {}) => ({
  name: '#1043', createdAt: '2026-11-16T10:00:00Z', cancelledAt: null, email: 'sam@example.com', phone: '+447700900123',
  displayFulfillmentStatus: 'UNFULFILLED',
  lineItems: { nodes: [{ title: 'ACX 2000w bundle', variantTitle: '29 / Sw900 / 20ah' }] },
  fulfillments: [], ...o,
});

describe('order questions', () => {
  it('spots a customer asking about an order they placed', () => {
    for (const t of ['where is my order', "where's my kit", 'any tracking?', 'has it been shipped yet', 'when will my bundle arrive', 'still not arrived', 'i ordered last week'])
      expect(asksAboutOrder(t)).toBe(true);
    for (const t of ['how do I order', 'is the 2000w good', 'what is your best bundle', 'does it fit a trek marlin'])
      expect(asksAboutOrder(t)).toBe(false);
  });

  it('tells the brain whether the order is already on express shipping', () => {
    const now = Date.parse('2026-11-17T10:00:00Z');
    expect(describeOrder(order(), now)).toContain('on standard shipping, not express');
    expect(describeOrder(order({ shippingLine: { title: 'Express (1 to 2 weeks)' } }), now)).toContain('already on express shipping');
    expect(describeOrder(order({ lineItems: { nodes: [{ title: 'ACX 2000w bundle', variantTitle: '29 / Sw900 / 20ah' }, { title: 'Express shipping upgrade', variantTitle: null }] } }), now)).toContain('already on express shipping');
    for (const t of ['can you ship it faster', 'can you send it any quicker', 'speed it up please']) expect(asksAboutOrder(t)).toBe(true);
  });

  it('knows which orders are UK stock', () => {
    expect(ukStock(order())).toBe(true);
    expect(ukStock(order({ lineItems: { nodes: [{ title: 'ACX 2000w bundle', variantTitle: '26 / Sw900 / 20ah' }] } }))).toBe(false);
    expect(ukStock(order({ lineItems: { nodes: [{ title: 'ACX 1500w bundle', variantTitle: '29 / Sw900 / 20ah' }] } }))).toBe(false);
  });

  it('counts working days without weekends', () => {
    const fri = Date.parse('2026-11-20T10:00:00Z');
    expect(workingDaysBetween(fri, fri + 3 * DAY)).toBe(1);   // Sat, Sun, Mon
  });

  it('sends tracking for a shipped order and names only the courier shown', () => {
    const now = Date.parse('2026-11-19T10:00:00Z');
    const note = describeOrder(order({ fulfillments: [{ createdAt: '2026-11-18T10:00:00Z', displayStatus: 'IN_TRANSIT', trackingInfo: [{ number: '1Z999', url: 'https://ups.com/t/1Z999', company: 'UPS' }] }] }), now);
    expect(note).toMatch(/tracking number 1Z999 with UPS/);
    expect(note).toMatch(/parcelpanel/);
    expect(note).not.toMatch(/team/);
  });

  it('says it is being prepared inside the window, and hands it over past it', () => {
    const inside = describeOrder(order(), Date.parse('2026-11-18T10:00:00Z'));
    expect(inside).toMatch(/being prepared/);
    expect(inside).toMatch(/Do not hand this to the team/);
    const late = describeOrder(order(), Date.parse('2026-11-25T10:00:00Z'));   // UK stock is 3 to 5 days
    expect(late).toMatch(/tracking is not available yet and the team is on it/);
    expect(late).toMatch(/past the usual window/);
    expect(late).toMatch(/order_status/);
    const factory = order({ lineItems: { nodes: [{ title: 'ACX 1000w bundle', variantTitle: '26 / Sw900 / 20ah' }] } });
    expect(describeOrder(factory, Date.parse('2026-11-30T10:00:00Z'))).toMatch(/2 to 3 weeks/);
    expect(describeOrder(factory, Date.parse('2026-11-30T10:00:00Z'))).toMatch(/being prepared/);
  });

  it('hands over stuck tracking and cancelled orders', () => {
    const now = Date.parse('2026-11-30T10:00:00Z');
    expect(describeOrder(order({ fulfillments: [{ createdAt: '2026-11-18T10:00:00Z', displayStatus: 'IN_TRANSIT', trackingInfo: [{ number: 'RM1', url: null, company: 'Royal Mail' }] }] }), now)).toMatch(/stuck/);
    expect(describeOrder(order({ cancelledAt: '2026-11-17T10:00:00Z' }), now)).toMatch(/cancelled/);
  });

  it('reads the order number a customer types', () => {
    expect(orderNumberIn('My order 1052 came today')).toBe('1052');
    expect(orderNumberIn('order number is #1034, any update?')).toBe('1034');
    expect(orderNumberIn('#1077')).toBe('1077');
    for (const t of ['is the 2000w good', 'i want to order 2000w bundle', 'call me on 07700900123', 'order please']) expect(orderNumberIn(t), t).toBeNull();
  });

  it('gives a UK parcel the DPD link and chases a label the courier has not scanned', () => {
    const now = Date.parse('2026-11-22T10:00:00Z');
    const uk = { shippingAddress: { countryCodeV2: 'GB' } };
    const sent = describeOrder(order({ ...uk, fulfillments: [{ createdAt: '2026-11-21T10:00:00Z', displayStatus: 'IN_TRANSIT', trackingInfo: [{ number: '1550', url: null, company: null }] }] }), now);
    expect(sent).toMatch(/shipping to GB/);
    expect(sent).toMatch(/tracking number 1550 with DPD \(https:\/\/www\.dpd\.co\.uk\)/);
    const label = describeOrder(order({ ...uk, fulfillments: [{ createdAt: '2026-11-19T10:00:00Z', displayStatus: 'LABEL_PRINTED', trackingInfo: [{ number: '1550', url: null, company: 'DPD' }] }] }), now);
    expect(label).toMatch(/has not scanned the parcel yet/);
    expect(label).toMatch(/chasing the warehouse and the courier/);
    expect(label).toMatch(/order_status/);
  });

  it('matches an order by the phone in the delivery address when the order itself has none', () => {
    const o = { email: null, phone: null, shippingAddress: { countryCodeV2: 'DE', phone: '+49 1516 8590887' } };
    expect(ownsOrder(o, '', '4915168590887')).toBe(true);
    expect(ownsOrder(o, '', '4915168590000')).toBe(false);
    expect(ownsOrder({ ...o, email: 'A@b.com'.toLowerCase() }, 'a@b.com', '')).toBe(true);
  });
});
