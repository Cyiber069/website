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

  it('reads the other ways a list is written, and never takes a line of a message for a person', () => {
    const rows = (t: string) => parseSendList(t, 'GB', ['ACX Ebikes', 'shop.example.com']).map((e) => [e.name, e.phone ?? e.email, e.message]);
    // Long dashes, pipes, tabs, bold marks, a label, the number in brackets, a country between the name and the number.
    expect(rows('1. **Sam Rider** — +44 7700 900111 — 48V battery\nHi Sam\n\nAna Volt | 07700 900222 | Spain\nHi Ana\n\nLee Chain\t(+44) 7700 900333\nHi Lee\n\nJo Pedal, Mob: +44 (0)7700 900444\nHi Jo\n\nMax Wheel (07700 900555)\nHi Max'))
      .toEqual([['Sam Rider', '+447700900111', 'Hi Sam'], ['Ana Volt', '+447700900222', 'Hi Ana'], ['Lee Chain', '+447700900333', 'Hi Lee'], ['Jo Pedal', '+447700900444', 'Hi Jo'], ['Max Wheel', '+447700900555', 'Hi Max']]);
    // The name on its own line, the number under it, the message after a label.
    expect(rows('Name: Sam Rider\nWhatsApp: 07700 900111\nMessage: Hi Sam, your kit is in.\n\n2. Ana Volt\nOrder: 1234\nEmail: ana@example.com\nMessage: Hi Ana.'))
      .toEqual([['Sam Rider', '+447700900111', 'Hi Sam, your kit is in.'], ['Ana Volt', 'ana@example.com', 'Hi Ana.']]);
    // Lines of a message stay in the message: a sign off, a tracking number, a date, a link, the shop's own details.
    const whole = 'Hi Sam, your kit has shipped.\nTracking: 15501234567890\nDelivery date: 05.01.2027\nhttps://example.com/track/15501234567890\nThanks, Dev\nACX Ebikes, hello@shop.example.com';
    expect(rows(`Sam Rider, 07700 900111\n${whole}`)).toEqual([['Sam Rider', '+447700900111', whole]]);
    expect(parseSendList(`Sam Rider, 07700 900111\n${whole}`, 'GB', ['ACX Ebikes', 'shop.example.com'])[0]!.note).toBe('');
    // The owner talking about a number is not a list.
    for (const t of ['Ask 07700 900111 why he has not ordered\nhe looked at the 72V battery', 'Did +44 7700 900111 reply?\nI sent him the link', 'Tell me about 07700 900111\nwhat did he buy']) expect(rows(t).filter((r) => r[2])).toEqual([]);
  });

  it('warns when a message holds a number it cannot place, also one with no plus, in brackets or with marks around it', () => {
    const noted = (t: string) => parseSendList(t).map((e) => /not theirs/.test(e.note));
    expect(noted('Sam Rider, 07700 900111\nHi Sam.\nana volt 447700900222 wants a battery\nHi Ana.')).toEqual([true]);
    expect(noted('Sam Rider, 07700 900111\nHi Sam.\nWhatsApp: +44 (0)7700 900222 Ana Volt\nHi Ana.')).toEqual([true]);
    expect(noted('Sam Rider, 07700 900111\nHi Sam.\nAna Volt messaged us on 07700 900222\nHi Ana.')).toEqual([true]);
    // His own number said back to him, a tracking number, a date and "call us on" are fine.
    expect(noted('Sam Rider, 07700 900111\nHi Sam, is 07700 900111 right? Your tracking number is 0034567890, it lands 05.01.2027. Call us on 07700 900999.')).toEqual([false]);
  });

  it('does not give the last person their own message to everyone above them', () => {
    const list = parseSendList('Sam Rider, 07700 900111\nTom Reed, tom@example.com\nHi Tom, your refund of £120 has gone through.');
    expect(list.map((e) => e.message)).toEqual(['', 'Hi Tom, your refund of £120 has gone through.']);
  });

  it('second look: remarks before the number, details under the name, table rows, and the owner just asking', () => {
    const rows = (t: string) => parseSendList(t).map((e) => [e.name, e.phone ?? e.email, e.message, e.note ? e.note.split(' ')[0] : '']);
    // A remark or an order number between the name and the number is a detail of that person.
    expect(rows('Sam Rider, 07700 900111\nHi Sam.\n\n2. Ana Volt (UK), did not finish her order, +44 7700 900222. 48V battery, £399, https://shop.example.com/products/a\n\nHi Ana.\n\nOrder #21035: Lee Chain, 07700 900333\nHi Lee.'))
      .toEqual([['Sam Rider', '+447700900111', 'Hi Sam.', ''], ['Ana Volt', '+447700900222', 'Hi Ana.', ''], ['Lee Chain', '+447700900333', 'Hi Lee.', '']]);
    // The name as a heading, the address and the product under it, the message as a quote.
    expect(rows('### 1. Sam Rider (Spain)\n- **WhatsApp:** +44 7700 900111\n- **Product:** 3000W bundle (£1,299)\n\n> Hi Sam, was something holding you back?\n\n### 2. Ana Volt (UK)\n- **Email:** ana@example.com\n- **Product:** 48V battery (£399)\n\n> Hi Ana, still thinking about it?'))
      .toEqual([['Sam Rider', '+447700900111', 'Hi Sam, was something holding you back?', ''], ['Ana Volt', 'ana@example.com', 'Hi Ana, still thinking about it?', '']]);
    // A sheet: the last cell is the message.
    expect(rows('Sam Rider\t07700 900111\t3000W bundle\tHi Sam, still want the 3000W bundle?')).toEqual([['Sam Rider', '+447700900111', 'Hi Sam, still want the 3000W bundle?', '']]);
    // A contact named inside a message, and the owner's own sign off, are not sent to unread.
    expect(rows('Sam Rider, 07700 900111\nHi Sam, your mate left his number for you\nTom Reed 07700 900333\nGive him a ring when you can.\n\nAdrian\n07700 900999\nACX Ebikes').map((r) => [r[0], r[3]]))
      .toEqual([['Sam Rider', ''], ['Tom Reed', 'Check'], ['Adrian', 'Check']]);
    // A number the row reader cannot split from an order number still sets off the warning.
    expect(rows('Sam Rider, 07700 900111\nHi Sam.\n\nAna Volt order 21035 07700 900222\nHi Ana.')).toEqual([['Sam Rider', '+447700900111', 'Hi Sam.\n\nAna Volt order 21035 07700 900222\nHi Ana.', 'This']]);
    // A message for the last person only, however it greets them.
    for (const m of ['Sam, your refund went through today.', 'Hiya Sam, your refund went through.', 'Good morning Sam, your refund went through.'])
      expect(parseSendList(`Amy Carter, 07700 900101\nAna Volt, 07700 900222\nSam Rider, 07700 900111\n${m}`).map((e) => Boolean(e.message))).toEqual([false, false, true]);
    // The owner asking about people is not a send list.
    for (const t of ['07700 900101\n07700 900102\n07700 900103\nwhich of these have replied', 'Sam Rider, +44 7700 900111, 3000W bundle\nAna Volt, +44 7700 900222, 48V battery\n\nWrite each of them a short message asking if they still want it',
      '07700 900111\nwho is this', 'Sam Rider 07700 900111 says his controller is dead\nwhat do I reply', '[10:15, 30/12/2026] +44 7700 900111: where is my kit\n[10:16, 30/12/2026] +44 7700 900222: mine has not come either\nwhat do I say to these two',
      'new number 07700 900111\ncan you save it as Sam Rider', 'which of these have ordered before?\n\n07700 900101\n07700 900102'])
      expect(parseSendList(t)).toEqual([]);
    // Numbers first and a real message is still a list.
    expect(parseSendList('07700 900101\n07700 900102\nHey, it is ACX Ebikes. They are back in stock. Still want one?')).toHaveLength(2);
  });
});
