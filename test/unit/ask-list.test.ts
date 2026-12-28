import { describe, expect, it } from 'vitest';
import { parseSendList, sameForAll, sendTimes } from '../../src/routes/ask-list';

// The shape the owner pastes into ACX Details (made up people and numbers).
const PASTE = `Sam Rider, +44 7700 900111

Hey Sam, it's ACX Ebikes 👋 Saw you were checking out the 3000W bundle but didn't finish. Want me to check it fits your bike first? Here's the link: https://acxebikes.com/products/acx-3000w-bundle

Dee Vale, +1 720 555 0168

Hey Dee, it's ACX Ebikes 👋 Any questions before you go for it?
Send me a pic of your bike. Call us on 07700 900999 if you get stuck.

Jo Lane, +353 89 555 2373 (check stock first)

Hey Jo, just checking, have you got a battery already?

Al Ardent, email Al.Ardent@example.com

Hi Al, thanks for looking at the kit.
Kind regards, ACX Ebikes

Sam Rider, 07700 900111

Hey Sam, again`;

describe('send list in ACX Details', () => {
  it('reads each person with the message under their line, and keeps notes out of the message', () => {
    const list = parseSendList(PASTE);
    expect(list.map((e) => [e.name, e.phone ?? e.email, e.note])).toEqual([
      ['Sam Rider', '+447700900111', ''], ['Dee Vale', '+17205550168', ''], ['Jo Lane', '+353895552373', 'check stock first'], ['Al Ardent', 'al.ardent@example.com', ''],
    ]);
    expect(list[0]!.message).toMatch(/^Hey Sam, it's ACX Ebikes 👋 .*acx-3000w-bundle$/);
    // A number inside a sentence is part of the message, not a new person. The same person twice is once.
    expect(list[1]!.message).toContain('Call us on 07700 900999 if you get stuck.');
    expect(list[2]!.message).toBe('Hey Jo, just checking, have you got a battery already?');
    expect(list[3]!.message).toBe('Hi Al, thanks for looking at the kit.\nKind regards, ACX Ebikes');
  });
  it('is not fooled by a plain question, and flags a number that is not complete', () => {
    expect(parseSendList('What did +44 7311 670312 say?')).toEqual([]);
    expect(parseSendList('Read the chat with +44 7311 670312')).toEqual([]);
    expect(parseSendList('Kit Fox, 07700 90\n\nHey Kit')[0]).toMatchObject({ phone: null, problem: 'That number does not look complete' });
  });
  it('one message for typed numbers only: a number the owner did not type is left out', () => {
    const got = sameForAll('+44 7700 900111, 07700 900222, +44 7700 900333', 'Hi from ACX', 'message +44 7700 900111 and 07700 900222: Hi from ACX');
    expect(got.map((e) => e.phone)).toEqual(['+447700900111', '+447700900222']);
  });
  it('starts at the press and spaces WhatsApp messages two minutes apart, whatever the hour', () => {
    const now = Date.UTC(2026, 11, 28, 0, 35);
    expect(sendTimes(['+447700900111', '+17205550168', null, '+447700900222'], now)).toEqual([now, now + 120_000, now, now + 240_000]);
  });
});

describe('extension versions', () => {
  it('only 0.7.10 and up (or a dev build) gets a message for a number with no chat yet', async () => {
    const { canStartChats } = await import('../../src/lib/version');
    expect(['0.7.6', '0.7.9', '0.6.12'].map(canStartChats)).toEqual([false, false, false]);
    expect(['0.7.10', '0.8.0', '1.0.0', 'test', null].map(canStartChats)).toEqual([true, true, true, true, true]);
  });
});

describe('a pasted list with untidy lines', () => {
  it('still sees a person whose line ends in a comma or a full stop', async () => {
    const { parseSendList } = await import('../../src/routes/ask-list');
    const list = parseSendList('Sam Jones, +44 7700 900123\nHi Sam, still want the kit?\nLogan Smith +44 7700 900456,\nHi Logan, your basket is saved.\nAda Lovelace ada@example.com.\nHi Ada.');
    expect(list.map((p) => [p.name, p.phone ?? p.email, p.message])).toEqual([
      ['Sam Jones', '+447700900123', 'Hi Sam, still want the kit?'], ['Logan Smith', '+447700900456', 'Hi Logan, your basket is saved.'], ['Ada Lovelace', 'ada@example.com', 'Hi Ada.'],
    ]);
  });
});
