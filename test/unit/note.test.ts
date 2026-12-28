import { describe, expect, it } from 'vitest';
import { noteSaysWait } from '../../src/brain/note';

describe('a note that tells the agent to hold back', () => {
  it('is an order to wait, not the word wait inside what to tell the customer', () => {
    for (const n of ['wait', 'Just wait for now', 'hold on, I will call him', 'leave it', 'I will ring her, do not reply', "don't answer this one"]) expect(noteSaysWait(n), n).toBe(true);
    for (const n of ['say sorry for the wait, it ships tomorrow', 'tell him to wait until Friday', 'it is 20 days, no reply from the courier yet', 'tell her we can not leave it at the door']) expect(noteSaysWait(n), n).toBe(false);
  });
});
