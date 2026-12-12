// A discount code may use symbols, not only letters and numbers (the owner, 2026-12-12).
import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/kb', () => ({}));
import { normaliseCode } from '../../src/discounts';

describe('normaliseCode', () => {
  it('keeps symbols, drops quotes and the full stop of a sentence, refuses spaces inside and odd characters', () => {
    expect(normaliseCode('@jake_20')).toBe('@jake_20');
    expect(normaliseCode('"MAC-CA$5".')).toBe('MAC-CA$5');
    expect(normaliseCode('JAKE+RIDES')).toBe('JAKE+RIDES');
    expect(normaliseCode('ja/ke<20>')).toBeNull();
    expect(normaliseCode('ab')).toBeNull();
  });
});
