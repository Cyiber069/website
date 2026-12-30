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

describe('a list the way Claude writes it (the owner, 2026-12-29)', () => {
  const CLAUDE = `Sam Kowal (Poland), +44 7700 900 123. 3000W bundle, 27.5, 20Ah, about PLN 3,100.

Hey Sam, it's ACX Ebikes. Saw you were checking out the 3000W bundle but didn't finish. Here's the link: https://acxebikes.com/products/acx-3000w-bundle

Rita Byrne (Ireland), +44 7700 900 456. 2000W kit, 27.5, €354. She's been back twice.

Hi Rita, it's ACX Ebikes. Order 12345678. It ships Monday.`;
  it('reads the person, the number and the message, and keeps the details after the number as a note', () => {
    const list = parseSendList(CLAUDE);
    expect(list.map((e) => [e.name, e.phone])).toEqual([['Sam Kowal', '+447700900123'], ['Rita Byrne', '+447700900456']]);
    expect(list[0]).toMatchObject({ note: '', info: 'Poland. 3000W bundle, 27.5, 20Ah, about PLN 3,100' });   // details, not a caution: the row stays ticked
    expect(list[0]!.message).toMatch(/^Hey Sam[\s\S]*acx-3000w-bundle$/);
    expect(list[1]!.message).toContain('Order 12345678. It ships Monday.');   // a line of the message is not a new person
    expect(list.every((e) => !e.problem)).toBe(true);
  });
});

describe('numbers first, then one message (the owner pastes checkout numbers this way)', () => {
  it('gives that one message to everybody in the list', () => {
    const list = parseSendList('+44 7700 900111\n+44 7700 900222\nSam, 07700 900333\nHey, it is ACX Ebikes. Still want the bundle?');
    expect(list).toHaveLength(3);
    expect(list.every((e) => e.message === 'Hey, it is ACX Ebikes. Still want the bundle?')).toBe(true);
  });
  it('leaves a list alone when two people have their own words', () => {
    const list = parseSendList('Sam, 07700 900333\nHi Sam\nKit, 07700 900444\n\nJo, 07700 900555\nHi Jo');
    expect(list.map((e) => e.message)).toEqual(['Hi Sam', '', 'Hi Jo']);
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

describe('the name of someone messaged from a list', () => {
  it('is not replaced by their own number when WhatsApp has no name for them', async () => {
    const { nameToStore } = await import('../../src/pipeline/noreply');
    expect(nameToStore('', '+44 7700 900111', 'Sam Kowal')).toBe('');            // nothing to write: Sam Kowal stays
    expect(nameToStore('', '+44 7700 900111', '')).toBe('+44 7700 900111');      // no name yet: the number is better than nothing
    expect(nameToStore('Sam K', '+44 7700 900111', 'Sam Kowal')).toBe('Sam K');  // a real name from WhatsApp still wins
    expect(nameToStore('', 'ACX riders group', 'Old name')).toBe('ACX riders group');
  });

  it('a person line in small letters, with an email or with a list number is still a person', () => {
    const got = parseSendList([
      '1. Sam Kowal (Poland), +44 7700 900123. 3000W bundle.', 'Hey Sam, was something holding you back?', '',
      '2. rita byrne (Ireland), +44 7700 900456. 2000W kit.', 'Hi Rita, any questions on the kit?', '',
      '3. Jo Lee (UK), jo@example.com. Battery.', 'Hi Jo, still thinking about the battery?',
    ].join('\n'));
    expect(got.map((e) => [e.name, e.phone ?? e.email, e.message])).toEqual([
      ['Sam Kowal', '+447700900123', 'Hey Sam, was something holding you back?'],
      ['rita byrne', '+447700900456', 'Hi Rita, any questions on the kit?'],
      ['Jo Lee', 'jo@example.com', 'Hi Jo, still thinking about the battery?'],
    ]);
    // A line of a message with a number in it is still a line of the message.
    expect(parseSendList('Sam, 07700 900333\nHi Sam, call us on 07700 900999. Any time.')).toHaveLength(1);
  });

  // The owner's list of 30 December: the people after the last phone number had the word "email" before their address
  // and a note after it. They were not seen, and their lines went to the last WhatsApp number (made up people here).
  const MIXED = `Sam Rider (UK), +44 7700 900111. 2000W bundle, 27.5, 25Ah, £619.

Hey Sam, it's ACX Ebikes 👋 Saw you were looking at the 2000W bundle but didn't finish. Here's the link: https://shop.example.com/products/a-2000w-bundle

Pat Stone, email pat.stone9@example.com. He's back for a fifth time, now on the 72V 30Ah battery on its own, £420.

Hi Pat, saw you've been looking at the 72V 30Ah battery on its own. Here's the link: https://shop.example.com/products/a-72v-battery

Kind regards, ACX Ebikes

lee marsh (US), email lee@example.com. 2000W kit, 26, $377.

Hi Lee, saw you were looking at the 2000W kit.

Kind regards, ACX Ebikes`;

  it('sees a person written as name, the word email, the address and a note, so nobody gets the next person in their message', () => {
    const list = parseSendList(MIXED);
    expect(list.map((e) => [e.name, e.phone ?? e.email, e.note])).toEqual([
      ['Sam Rider', '+447700900111', ''], ['Pat Stone', 'pat.stone9@example.com', ''], ['lee marsh', 'lee@example.com', ''],
    ]);
    expect(list[0]!.message).not.toMatch(/@|Pat|Lee/);
    expect(list[1]!.message).toMatch(/^Hi Pat[\s\S]*Kind regards, ACX Ebikes$/);
  });

  it('leaves a row unticked with a warning when its message still holds an email or a number that is not theirs', () => {
    const list = parseSendList(`Sam Rider, +44 7700 900111

Hey Sam, any questions?

and then the next one is pat@example.com who wants a battery, or ring them on 07700 900222

Dee Vale, +44 7700 900333

Hey Dee, your order went out on 2026-12-30 and came to £1,200. My number is +44 7700 900333`);
    expect(list.map((e) => [e.name, /not theirs/.test(e.note)])).toEqual([['Sam Rider', true], ['Dee Vale', false]]);
  });
});
