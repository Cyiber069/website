import { describe, expect, it, vi } from 'vitest';

// The knowledge base bundles the seed documents (.md imports), which only the Worker build can load.
vi.mock('../../src/kb', () => ({
  PRODUCT_PICKER_ID: 'product_picker',
  buildKnowledgeContext: async () => ({ mode: 'empty', stable: '', retrieved: '', docs: [], tokens: 0 }),
  addLearnedFact: async () => null,
  syncStore: async () => ({}),
}));

import { neverUrgentForUnseeable } from '../../src/brain/decide';
import type { Decision } from '../../src/types';

const escalated = (language = 'en'): Decision => ({
  action: 'escalate', parts: ['Let me check that with the team'], confidence: 0.3,
  escalate: { question: 'unknown message', reason: 'cannot see it', category: 'other' },
  tone: { language } as Decision['tone'], flags: { opt_out: false, asked_if_bot: false, needs_human: false }, kb_refs: [], note: '', usage: null,
});

describe('a message the inbox cannot show', () => {
  it('is answered with a friendly line and never goes to Urgent', () => {
    const d = neverUrgentForUnseeable(escalated(), true);
    expect(d.action).toBe('reply');
    expect(d.escalate).toBeNull();
    expect(d.parts).toEqual(['Hey! What would you like to know?']);
  });
  it('leaves every other escalation alone', () => {
    expect(neverUrgentForUnseeable(escalated(), false).action).toBe('escalate');
    expect(neverUrgentForUnseeable(escalated('de'), true).action).toBe('escalate');
  });
});
