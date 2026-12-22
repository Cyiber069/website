// What Jarvis makes of the owner's spoken words (public/js/jarvis-words.js). The one that matters most: a
// message is sent only on a clear yes, never on a half sentence, a no or somebody talking in the room.
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS dashboard module
import { briefing, BYE, called, cardLine, CUT, parse, pause, pieces, queueOf, speakable, wake } from '../../public/js/jarvis-words.js';

const act = (t: string, mode = 'idle') => parse(t, mode).act;

describe('jarvis words', () => {
  it('the laptop app only answers to Hey Jarvis', () => {
    expect(called('Hey Jarvis, open Shopify.')).toBe('open Shopify.');
    expect(called('So yeah, that is it. Hey, Jarvis.')).toBe('');
    expect(called('Hey Claude open the inbox')).toBe('open the inbox');
    for (const t of ['Hey Javis.', 'A. Javis.', 'Kay Jarvis', 'Hay Javis', 'Hey Jarvis']) expect(called(t)).toBe('');
    for (const t of ['Is a Jarvis app any good', 'that is a Javis', 'Hey Java is slow', 'Jarvis is not listening to me', 'I told Jarvis to do it', 'open Shopify', 'the customer service was great']) expect(called(t)).toBeNull();
  });
  it('wakes on its name only', () => {
    expect(wake("Hey Jarvis, can you check my morning routine")).toBe('can you check my morning routine');
    expect(wake('hey Travis')).toBe('');
    expect(wake('hey Claude open the inbox')).toBe('open the inbox');
    expect(wake('the customer service was great')).toBeNull();
  });

  it('sends only on a clear yes', () => {
    for (const t of ['send it', 'Yes.', 'yeah send it', 'yes please send it', 'go ahead', "that's perfect send it"]) expect(act(t, 'confirm'), t).toBe('send');
    for (const t of ["don't send it", 'no', 'no do not send it', 'wait', 'yes but it is wrong', 'send it tomorrow instead', 'I will send it later', 'change it to we ship Friday', 'what did they say', 'thanks', 'next', 'the parcel was sent']) expect(act(t, 'confirm'), t).not.toBe('send');
    // The agent's own draft on a customer: a lone yes is not enough.
    expect(act('yeah', 'card')).toBe('unsure');
    expect(act('send it', 'card')).toBe('send');
    expect(act('send it')).not.toBe('send');
  });

  it('takes the reply out of what was said', () => {
    expect(parse('Yeah, just respond to them with this', 'card')).toEqual({ act: 'reply', text: '' });
    expect(parse('tell them we ship on Monday', 'card')).toEqual({ act: 'reply', text: 'we ship on Monday' });
    expect(parse('Tell her to send a photo of the box', 'card')).toEqual({ act: 'reply', text: 'please send a photo of the box' });
    expect(parse('We cover the import duty for them', 'card')).toEqual({ act: 'reply', text: 'We cover the import duty for them' });
    expect(parse('Next week we have more in stock', 'dictate')).toEqual({ act: 'reply', text: 'Next week we have more in stock' });
    expect(parse('change it to we ship Friday', 'confirm')).toEqual({ act: 'change', text: 'we ship Friday' });
  });

  it('tells commands, questions and places apart', () => {
    for (const t of ['can you check like my morning routine', "what's happening in the business", 'check my urgent messages']) expect(act(t), t).toBe('brief');
    expect(act('next customer', 'card')).toBe('next');
    expect(act('mark it as done', 'card')).toBe('done');
    expect(act('what did he order', 'card')).toBe('ask');
    expect(act('message order 21020 and ask for her bank details', 'card')).toBe('ask');
    expect(act('how many orders today')).toBe('ask');
    expect(act("that's all")).toBe('stop');
    expect(parse('open the inbox').go.url).toBe('#/inbox');
    expect(parse('open whatsapp').go.url).toBe('lane:whatsapp');
    expect(parse('open order 21020').go.url).toContain('query=21020');
    expect(parse('open sky news dot com').go.url).toBe('https://skynews.com');
    expect(act('show me how today is going')).toBe('ask');
  });

  it('waits for the end of a thought, and knows a stop from a goodbye', () => {
    for (const t of ['Open Shopify and', 'So I want to', 'Okay so now use the...', 'Like,']) expect(pause(t), t).toBeGreaterThan(3000);
    expect(pause('Open Shopify.')).toBe(1000); expect(pause('Can you tell me how many orders came in yesterday?')).toBe(800); expect(pause('There is this one customer who keeps on writing.')).toBe(1500); expect(pause('Yes.')).toBe(300);
    for (const t of ["that's all", "no that's it thanks", "yeah we're done", 'ok bye', 'thanks bye']) expect(BYE.test(t), t).toBe(true);
    for (const t of ["that's all the orders we have", 'we are done with the battery what is next', 'yes', 'stop']) expect(BYE.test(t), t).toBe(false);
    for (const t of ['stop', 'jarvis stop', 'okay wait', 'stop talking please']) expect(CUT.test(t), t).toBe(true);
    for (const t of ['stop the video agent', 'wait for the order to ship']) expect(CUT.test(t), t).toBe(false);
  });

  it('says things the way they should sound', () => {
    expect(speakable('Order #21020 is **ready** 🙏 https://x.com/a')).toBe('Order 2 1 0 2 0 is ready a link');
    expect(pieces(`One. ${'word '.repeat(90)}`).every((p: string) => p.length <= 180)).toBe(true);
    expect(pieces('Saved keep-me.txt for you. It said "done." Next?')).toEqual(['Saved keep-me.txt for you.', 'It said "done."', 'Next?']);
    const q = queueOf({ urgent: [{ id: 'a', category: 'other', created_at: 1, customer: 'Jo', channel: 'gmail' }, { id: 'b', category: 'refund_return', created_at: 2, customer: 'Al', channel: 'whatsapp', customer_message: 'I want my money back', question: 'Refund?' }], review: [{ id: 'r', customer: 'Pat', parts: ['Hi', 'There'], channel: 'gmail' }] });
    expect(q.map((u: any) => u.id)).toEqual(['b', 'a', 'r']);
    const all = [briefing({ counts: { inbound_today: 4, auto_today: 3 }, agent: { enabled: true }, device: { online: true } }, q, 9), cardLine(q[0], 3_600_002), cardLine(q[2], 60_000)].join(' ');
    expect(all).toContain('3 customers need you. 1 is about money back.');
    expect(all).toContain('Al on WhatsApp, 1 hour ago. This one is about money back. They said: I want my money back.');
    expect(all).toContain('I would reply: Hi There. Say send it');
    expect(all).not.toMatch(/[-–—]/);
  });
});
