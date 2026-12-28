import { describe, expect, it } from 'vitest';
import { sponsorCodeClaim, withoutSponsorCodeClaim } from '../../src/brain/rules';

describe('never say sponsors get discount codes', () => {
  it('spots the lines the owner hates', () => {
    expect(sponsorCodeClaim('Discount codes are only for our sponsored creators.')).toBe(true);
    expect(sponsorCodeClaim('Discount codes are only for our sponsored riders')).toBe(true);
    expect(sponsorCodeClaim('Our creators get £20 off codes')).toBe(true);
    expect(sponsorCodeClaim('Sponsored riders get a code for their followers')).toBe(true);
  });
  it('leaves normal replies alone', () => {
    expect(sponsorCodeClaim('Our prices are already on sale, so the site price is the best price')).toBe(false);
    expect(sponsorCodeClaim('Send me your TikTok and I will pass it to the team')).toBe(false);
    expect(sponsorCodeClaim('The 5000W does around 50 to 60 mph for experienced riders')).toBe(false);
  });
  it('removes only that sentence', () => {
    expect(withoutSponsorCodeClaim('No other codes I\'m afraid. Our prices are already on sale. Discount codes are only for our sponsored creators. Want me to check your battery size?'))
      .toBe('No other codes I\'m afraid. Our prices are already on sale. Want me to check your battery size?');
  });
});

import { promisesRefund, withoutRefundPromise } from '../../src/brain/rules';
describe('never promise a refund or a return', () => {
  it('spots promises', () => {
    for (const t of ["We'll refund you today", 'Your refund has been approved', 'Yes, you can return it within 14 days', "I'll send you a replacement", "You'll get a full refund", 'We can take it back'])
      expect(promisesRefund(t)).toBe(true);
  });
  it('leaves the holding reply and the policy wording alone', () => {
    for (const t of ["I'm passing it straight to the team so they can sort it properly", 'Returns are within 14 days if unused and unfitted', 'Can you send me your order number?'])
      expect(promisesRefund(t)).toBe(false);
    expect(withoutRefundPromise("I'm really sorry. We'll refund you today. I'm passing it to the team.")).toBe("I'm really sorry. I'm passing it to the team.");
  });
});

import { renderConversation, type RawDecision } from '../../src/brain/prompt';
import { enforceDecision } from '../../src/brain/rules';
import { analyzeTone } from '../../src/brain/tone';
import { DEFAULT_SETTINGS } from '../../src/lib/settings';
import type { DecideInput, HistoryMessage } from '../../src/types';
describe('a free kit ask gets the sponsorship answer', () => {
  const line = 'Our creators get £20 off codes and 5% commission on every order.';
  const run = (ask: string) => {
    const history: HistoryMessage[] = [{ direction: 'in', author: 'customer', body: ask, kind: 'text', ts: 1_794_700_000_000 }];
    const d: RawDecision = { action: 'reply', parts: [`We don't send out free kits. ${line}`], confidence: 0.9, escalate: null, flags: { opt_out: false, asked_if_bot: false, needs_human: false }, kb_refs: [], note: '' };
    const input: DecideInput = { channel: 'tiktok', contact_name: null, subject: null, history, context_notes: [], now: 1_794_700_000_000, mode: 'live' };
    return enforceDecision(d, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources: `£20 off 5% commission\n${renderConversation(history, input.now)}` }).parts.join(' ');
  };
  it('keeps the code line for a free kit or follow back ask, and still removes it for free delivery', () => {
    expect(run('But could i get a free kot Kit For conetent')).toContain('5% commission');
    expect(run('can you follow me back')).toContain('5% commission');
    expect(run('is it free delivery on the kit')).not.toContain('5% commission');
  });
});

import { ASK_MORE_LINE, NOTED_LINE, promisesFollowUp, soundsUnsure } from '../../src/brain/rules';
describe('small questions: no promise that nobody keeps', () => {
  it('spots a promise to check or come back', () => {
    for (const t of ['Let me check that with the warehouse so I give you the right answer', "I\u2019ll get back to you on that", 'Checking that with the team now', "We're confirming that with the warehouse so I give you the right answer", "I'm passing this to the team now so it's sorted properly", 'Good question, let me check that for you', "I'll get the team to confirm the warranty for you", 'I will get the team to confirm that for you', 'Your question about the warranty is still with the team', "Sorry for the wait, I've chased the team"])
      expect(promisesFollowUp(t), t).toBe(true);
  });
  it('lets a full reply and the ready made lines through', () => {
    for (const t of [ASK_MORE_LINE, NOTED_LINE, 'The 2000W does around 32 to 38 mph', 'Check the size chart on the product page', 'Our team builds every wheel by hand'])
      expect(promisesFollowUp(t), t).toBe(false);
    for (const t of [ASK_MORE_LINE, NOTED_LINE]) expect(soundsUnsure(t)).toBe(false);
  });
});
