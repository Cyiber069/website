import { describe, expect, it } from 'vitest';
import { asksAboutOrder, describeOrder, orderNumberIn, ownerOrderFacts, ukStock, workingDaysBetween, ownsOrder } from '../../src/shopify/orders';
import { bankAskWarning } from '../../src/brain/prompt';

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
    expect(ukStock(order({ lineItems: { nodes: [{ title: 'ACX 1500w bundle', variantTitle: '29 / Sw900 / 20ah' }] } }))).toBe(true);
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
    expect(describeOrder(factory, Date.parse('2026-11-25T10:00:00Z'))).toMatch(/7 to 10 days from our factory.*being prepared/);
    expect(describeOrder(factory, Date.parse('2026-11-28T10:00:00Z'))).toMatch(/past the usual window/);
  });

  it('uses the time on the delivery option an order abroad paid for', () => {
    const day = (n: number) => Date.parse('2026-11-16T10:00:00Z') + n * DAY;
    const to = (countryCodeV2: string, title: string | null) => order({ shippingAddress: { countryCodeV2 }, shippingLine: { title } });
    expect(describeOrder(to('BE', 'FREE EU Express (2-4 weeks) *ETA'), day(20))).toMatch(/2 to 4 weeks.*being prepared/);
    expect(describeOrder(to('BE', 'FREE EU Express (2-4 weeks) *ETA'), day(29))).toMatch(/past the usual window/);
    expect(describeOrder(to('IE', 'Standard (40 to 50 days)'), day(45))).toMatch(/40 to 50 days.*being prepared/);
    expect(describeOrder(to('US', 'Standard, around 45 days'), day(30))).toMatch(/around 45 days.*being prepared/);
    expect(describeOrder(to('GB', 'Northern Ireland Standard (40 to 50 days)'), day(20))).toMatch(/40 to 50 days.*being prepared/);
    expect(describeOrder(to('GB', 'FREE Standard Shipping, England, Scotland and Wales only (3'), day(9))).toMatch(/3 to 5 working days.*past|past.*3 to 5 working days/);
    expect(describeOrder(to('FR', 'Shipping'), day(5))).toMatch(/name none/);
  });

  it('hands over stuck tracking and cancelled orders', () => {
    const now = Date.parse('2026-11-30T10:00:00Z');
    expect(describeOrder(order({ fulfillments: [{ createdAt: '2026-11-18T10:00:00Z', displayStatus: 'IN_TRANSIT', trackingInfo: [{ number: 'RM1', url: null, company: 'Royal Mail' }] }] }), now)).toMatch(/chasing the warehouse and the courier/);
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
    expect(label).toMatch(/we are chasing it/);
    expect(label).toMatch(/order_status/);
  });

  it('matches an order by the phone in the delivery address when the order itself has none', () => {
    const o = { email: null, phone: null, shippingAddress: { countryCodeV2: 'DE', phone: '+49 1516 8590887' } };
    expect(ownsOrder(o, '', '4915168590887')).toBe(true);
    expect(ownsOrder(o, '', '4915168590000')).toBe(false);
    expect(ownsOrder({ ...o, email: 'A@b.com'.toLowerCase() }, 'a@b.com', '')).toBe(true);
  });
  it('gives the owner the money on an order: the total, a recorded refund and a refund that failed', () => {
    const gbp = (amount: string) => ({ shopMoney: { amount, currencyCode: 'GBP' } });
    const facts = ownerOrderFacts(order({
      name: '#21077', displayFinancialStatus: 'PARTIALLY_REFUNDED', totalPriceSet: gbp('449.0'),
      refunds: [{ createdAt: '2026-12-16T11:46:53Z', note: 'Refund sent, minus fees.', totalRefundedSet: gbp('436.88') }],
      transactions: [{ kind: 'SALE', status: 'SUCCESS', createdAt: '2026-12-13T22:24:30Z', amountSet: gbp('449.0') }, { kind: 'REFUND', status: 'FAILURE', createdAt: '2026-12-15T09:00:00Z', amountSet: gbp('436.88') }],
    }));
    expect(facts).toContain('Order total: £449.00, payment partially refunded.');
    expect(facts).toContain('£436.88 on 2026-12-16');
    expect(facts).toContain('for the owner only and never for the customer: "Refund sent, minus fees."');
    expect(facts).toContain('A refund of £436.88 to their original payment was tried on 2026-12-15 and failed.');
    // An order read without the money fields still reads, and says nothing about money.
    expect(ownerOrderFacts(order())).toBe('Order #1043, placed 2026-11-16. Items: ACX 2000w bundle (29 / Sw900 / 20ah). Status: not shipped yet.');
    expect(ownerOrderFacts(order({ totalPriceSet: gbp('595') }))).toContain('No refund is recorded in Shopify');
  });

  it('warns the owner about a draft that asks for bank or card details without the safety line', () => {
    expect(bankAskWarning('Please send your sort code and account number.')).toContain('Check the draft');
    expect(bankAskWarning('Can you send your card details so we can refund you?')).toContain('Check the draft');
    expect(bankAskWarning('We only need your sort code and account number. We will never ask for your card number, PIN or password.')).toBe('');
    expect(bankAskWarning('Your kit ships on Monday.')).toBe('');
  });
});
