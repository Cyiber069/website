import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/kb', () => ({}));
import { asksMoneyBack } from '../../src/brain/rules';

describe('refund and chargeback messages the agent never answers', () => {
  it('catches refund demands, chargebacks, disputes and legal threats', () => {
    for (const t of ['I want a refund', 'give me my money back', 'refund me now', 'I’ll do a chargeback', 'I will dispute this with my bank', 'where is my refund', 'going to trading standards', 'this is a scam', 'still waiting for my refund', 'my refund has not arrived']) {
      expect(asksMoneyBack(t), t).toBe(true);
    }
  });
  it('leaves normal questions alone', () => {
    for (const t of ['what is your returns policy?', 'do you offer refunds if it does not fit?', 'how fast is the 2000W', 'where is my order', 'can I pay with my card']) {
      expect(asksMoneyBack(t), t).toBe(false);
    }
  });
});
