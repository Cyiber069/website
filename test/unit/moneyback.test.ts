import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/kb', () => ({}));
import { asksMoneyBack } from '../../src/brain/rules';

describe('refund and chargeback messages the agent never answers', () => {
  it('catches refund demands, chargebacks, disputes and legal threats', () => {
    for (const t of ['I want a refund', 'give me my money back', 'refund me now', 'I’ll do a chargeback', 'I will dispute this with my bank', 'where is my refund', 'going to trading standards', 'this is a scam', 'still waiting for my refund', 'my refund has not arrived', 'you scammed me', 'I am going to my bank about this', 'I’ll claim through my bank', 'this is fraud', 'what a scam']) {
      expect(asksMoneyBack(t), t).toBe(true);
    }
  });

  it('leaves somebody who is trying to buy alone (rules audit 2026-12-28)', () => {
    for (const t of ['my bank blocked the payment as fraudulent, how else can i pay', 'can i pay through my bank instead of card', 'i need to call my bank to raise my limit then ill order',
      'loads of scammers on tiktok are you legit', 'can i get my money back if it turns up faulty', 'do i get a refund if it never arrives', 'i dont want to dispute anything just want to know where it is']) {
      expect(asksMoneyBack(t), t).toBe(false);
    }
    for (const t of ['if it doesnt arrive tomorrow i want a refund', 'I will claim through my bank', 'you lot are scammers']) expect(asksMoneyBack(t), t).toBe(true);
  });
  it('leaves normal questions alone', () => {
    for (const t of ['what is your returns policy?', 'do you offer refunds if it does not fit?', 'how fast is the 2000W', 'where is my order', 'can I pay with my card', 'Is this site legit or a scam? I want to order the 5000W', 'can I pay from my bank account?', 'my bank blocked the payment, can I try again', 'is it a scam or real', 'do you pay the commission to revolut?', 'how do I get paid for my code', 'here are my bank details for the commission', 'someone bought with my code, how do i get my money']) {
      expect(asksMoneyBack(t), t).toBe(false);
    }
  });
});
