import { describe, expect, it } from 'vitest';
import { closesChat, noReplyNeeded, signOffReply } from '../../src/pipeline/noreply';

describe('noReplyNeeded', () => {
  it('skips streak counting and lone reactions', () => {
    for (const t of ['day 12', 'Day 13', 'DAY 14!!', 'day 15 🙏', 'Day 16 of messaging ACX until I get a free kit', 'day 100 until free bike', 'd17', '👍', '🔥🔥', '😂 😂']) {
      expect(noReplyNeeded(t), t).toBe(true);
    }
    expect(noReplyNeeded('', 'sticker')).toBe(true);
  });
  it('answers real questions, even ones that start with day', () => {
    for (const t of ['day 12 and my order still has not come', 'how fast does the 2000w go', 'ok but which battery do I need', 'day 3 of waiting for my refund', 'yo', 'thanks bro, one more question']) {
      expect(noReplyNeeded(t), t).toBe(false);
    }
  });
});

describe('closesChat', () => {
  it('skips a lone sign off after a shop message that asked nothing', () => {
    for (const t of ['ok', 'Thanks bro', 'ok cheers mate', 'perfect thank you 👍', 'nice one', 'Thanks!']) expect(closesChat(t, 'You can grab it here https://x.example'), t).toBe(true);
  });
  it('lets the agent read it after a question, with no shop message, or when it says more', () => {
    expect(closesChat('ok', 'Want the link with the SW900 picked?')).toBe(false);
    expect(closesChat('thanks', null)).toBe(false);
    for (const t of ['ok how do I pay', 'thanks, does it fit a 26 inch', 'ok but its too much', 'no']) expect(closesChat(t, 'It ships in 3 to 5 days'), t).toBe(false);
  });
});

describe('signOffReply', () => {
  it('answers a thank you once, with the arrival line when the chat is about their order', () => {
    const welcome = signOffReply('Thanks bro', 'It ships in 3 to 5 days')!;
    expect(welcome).toMatch(/questions/);
    expect(signOffReply('cheers', 'Your order #21050 has shipped', true)).toMatch(/let me know when it arrives/);
    expect(signOffReply('ok', 'It ships in 3 to 5 days')).toMatch(/^👍/);
    // They answer our line with another ok: one reply was enough.
    expect(signOffReply('ok', welcome)).toBeNull();
  });
});
