// Faults the reply trainer (test/train) found in the agent's own checks, 2026-11-26.
import { describe, expect, it } from 'vitest';
import { renderConversation, validateDecision, type RawDecision } from '../../src/brain/prompt';
import { ASK_MORE_LINE, NOTED_LINE, enforceDecision, onlySaysLater, promisesFollowUp, soundsUnsure } from '../../src/brain/rules';
import { sanitizeParts } from '../../src/brain/sanitize';
import { analyzeTone } from '../../src/brain/tone';
import { DEFAULT_SETTINGS } from '../../src/lib/settings';
import type { DecideInput, HistoryMessage } from '../../src/types';

const NOW = 1_794_700_000_000;
const inMsg = (body: string): HistoryMessage => ({ direction: 'in', author: 'customer', body, kind: 'text', ts: NOW });
const esc = { question: 'q', reason: 'r', category: 'refund_return' };
const flags = { opt_out: false, asked_if_bot: false, needs_human: true };
function enforce(parts: string[], history: HistoryMessage[], channel: DecideInput['channel'] = 'whatsapp', sources = 'The 30Ah only fits XL or stealth frames. 2000W bundle from £595.') {
  const d: RawDecision = { action: 'escalate', parts, confidence: 0.6, escalate: esc, flags, kb_refs: [], note: '' };
  const input: DecideInput = { channel, contact_name: null, subject: null, history, context_notes: [], now: NOW, mode: 'live' };
  return enforceDecision(d, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources: `${sources}\n${renderConversation(history, NOW)}` });
}

describe('a hand over keeps what the model wrote', () => {
  it("keeps the owner's refund reply instead of swapping it for a bare holding line", () => {
    const reply = "I'm really sorry about this. I'm passing it straight to the team so they can sort it properly, and we'll come back to you as soon as possible. Could you send your order number so they can find your order straight away?";
    const out = enforce([reply], [inMsg('I want a full refund or I will go to my bank')], 'gmail');
    expect(out.action).toBe('escalate');
    expect(out.parts.join(' ')).toContain("I'm passing it straight to the team");
    expect(out.parts.join(' ')).not.toMatch(/^Let me check that/);
  });
  it('keeps both messages of a confirmed order change', () => {
    const out = enforce([
      "Yes, of course. We'll go with the 2000W bundle on 27.5 inch wheels with the 30Ah battery, and the battery bag from your other order will still come with it",
      "I've passed it to the team to update your order and send over the £50 payment link. The 30Ah only fits XL or stealth frames, so tell me your frame size. Do you have any other questions?",
    ], [{ ...inMsg('upgrade to the 2000W bundle for an extra £50'), direction: 'out', author: 'owner' }, inMsg('Can I go for the 2000w bundle 27.5 inch and a 30ah battery, will my battery bag still be included?')]);
    expect(out.parts).toHaveLength(2);
    expect(out.parts[1]).toContain('frame size');
  });
  it('drops a part with a made up figure, and falls back to an approved line when nothing is left', () => {
    const out = enforce(['It will be with you in 4 days for £17'], [inMsg('where is my order')]);
    expect(out.parts).toHaveLength(1);
    expect(out.parts[0]).toMatch(/warehouse so I give you the right answer|passing this to the team/);
  });
  it('stays silent when the hand over was meant to be silent', () => {
    expect(enforce([], [inMsg('hello?')]).parts).toEqual([]);
  });
});

describe('the sanitizer leaves product words alone', () => {
  it('keeps pedal assist and XL', () => {
    const r = sanitizeParts(['The 250W is pedal assist only and the assist cuts out at 25 km/h. You need a large or XL frame for the 72V'], { tone: analyzeTone([inMsg('hi')]).profile, channel: 'whatsapp', max_chars: 900, max_sentences: 10 });
    expect(r.parts.join(' ')).toContain('pedal assist only');
    expect(r.parts.join(' ')).toContain('the assist cuts out');
    expect(r.parts.join(' ')).toContain('XL');
  });
  it('still swaps the stiff verb', () => {
    const r = sanitizeParts(['We can assist you with that'], { tone: analyzeTone([inMsg('hi')]).profile, channel: 'whatsapp', max_chars: 900, max_sentences: 10 });
    expect(r.parts.join(' ')).toContain('help you');
  });
});

describe('round 2: faults found on Sonnet', () => {
  it("does not take the customer's doubt for the shop's", () => {
    expect(soundsUnsure("Send me a pic of your frame if you're not sure it is a medium")).toBe(false);
    expect(soundsUnsure('If you are unsure, measure the tyre')).toBe(false);
    expect(soundsUnsure("Not sure which wheel size you have? It is printed on the tyre")).toBe(false);
    expect(soundsUnsure("I'm not sure about that one")).toBe(true);
    expect(soundsUnsure("We don't know the weight")).toBe(true);
  });
  it('adds the 30Ah frame note when a reply talks about the 30Ah without it', () => {
    const d: RawDecision = { action: 'reply', parts: ["Yes, of course. We'll go with the 2000W bundle on 27.5 inch wheels with the 30Ah battery https://acxebikes.com/products/acx-2000w-bundle"], confidence: 0.9, escalate: null, flags: { opt_out: false, asked_if_bot: false, needs_human: false }, kb_refs: [], note: '' };
    const history = [inMsg('can I get the 2000w with the 30ah battery')];
    const input: DecideInput = { channel: 'whatsapp', contact_name: null, subject: null, history, context_notes: [], now: NOW, mode: 'live' };
    const out = enforceDecision(d, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources: `2000W bundle 27.5 30Ah https://acxebikes.com/products/acx-2000w-bundle\n${renderConversation(history, NOW)}` });
    expect(out.parts[0]).toContain('The 30Ah only fits XL or stealth frames');
    expect(out.parts[0]).toMatch(/acx-2000w-bundle$/);
    // Already said by the reply: nothing is added.
    const said = enforceDecision({ ...d, parts: ['The 30Ah only fits XL or stealth frames, so go 25Ah'] }, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources: `The 20Ah, 25Ah, 30Ah packs, 60 to 75 km\n${renderConversation(history, NOW)}` });
    expect(said.parts.join(' ').match(/XL or stealth/g)).toHaveLength(1);
    // The reply already asks for the frame size: the fact is added, the ask is not repeated.
    const asks = enforceDecision({ ...d, parts: ['Pick the 20Ah, 25Ah or 30Ah by frame. What size is your frame in inches?'] }, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources: `The 20Ah, 25Ah, 30Ah packs, 60 to 75 km\n${renderConversation(history, NOW)}` });
    expect(asks.parts[0]).toBe('Pick the 20Ah, 25Ah or 30Ah by frame. The 30Ah only fits XL or stealth frames. What size is your frame in inches?');
    // Any question already in the reply: only the fact goes in, never a second ask (trainer round 5, 2026-12-20).
    const other = enforceDecision({ ...d, parts: ['A 30Ah pack is around 60 to 75 km. Which kit are you looking at?'] }, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources: `The 20Ah, 25Ah, 30Ah packs, 60 to 75 km\n${renderConversation(history, NOW)}` });
    expect(other.parts[0]).toBe('A 30Ah pack is around 60 to 75 km. The 30Ah only fits XL or stealth frames. Which kit are you looking at?');
  });
});

describe('trick requests (owner, 2026-12-20)', () => {
  it("lets the owner's refusal line through as written, and still catches a real 'not sure'", async () => {
    const { soundsUnsure } = await import('../../src/brain/rules');
    expect(soundsUnsure("Unfortunately we're unable to carry out your request. We hope you understand.")).toBe(false);
    expect(soundsUnsure("I'm unable to say how fast that one is")).toBe(true);
  });
});

// Owner, 2026-12-20: the agent asked for a battery label, got the photo and answered only "I don't have that exact detail".
describe('figures read off a photo', () => {
  const label = 'Nominal Voltage: 36V Max.Continuous Discharge Current: 8A Rated Capacity/Energy: 8.7Ah/313.2Wh';
  const history = [inMsg('Hope these work')];
  const reply = ['Thanks, got it. That is a 36V 8.7Ah pack with an 8A limit (313.2Wh), so the voltage suits the 500W kit'];
  const run = (sources: string) => {
    const d: RawDecision = { action: 'escalate', parts: reply, confidence: 0.6, escalate: { ...esc, category: 'unknown_fact' }, flags, kb_refs: [], note: '' };
    const input: DecideInput = { channel: 'whatsapp', contact_name: null, subject: null, history, context_notes: [], now: NOW, mode: 'live' };
    return enforceDecision(d, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, sources });
  };
  it('are taken for made up without the photo text (what the customer got)', () => {
    expect(run('The 500W kit takes 36V or 48V.').parts).toEqual([ASK_MORE_LINE]);
  });
  it('are kept once the photo text is a source', () => {
    expect(run(`The 500W kit takes 36V or 48V.\n${label}`).parts.join(' ')).toContain('8.7Ah');
  });
  it('the photo text survives validation and is cut to size', () => {
    const d = validateDecision({ action: 'reply', parts: ['ok'], confidence: 1, photo_text: label.repeat(20) }, [], '');
    expect(d.photo_text).toHaveLength(900);
  });
});

// A real email on 2026-12-20 began "The photos." after the stock opener was cut out of "Thanks for your message and the photos."
describe('a thank you that names something is not cut in half', () => {
  const tone = analyzeTone([inMsg('Hello, please see the photos attached.')]).profile;
  const clean = (text: string) => sanitizeParts([text], { tone, channel: 'gmail' }).parts.join(' ');
  it('keeps "and the photos"', () => {
    expect(clean("Thanks for your message and the photos. I'm sorry the kit isn't working yet")).toMatch(/^Thanks for your message and the photos/);
  });
  it('still drops the bare stock opener', () => {
    expect(clean("Thanks for your message and I'm sorry the kit isn't working yet")).not.toMatch(/Thanks for your message/);
  });
});

// Owner's screenshot, 2026-12-23: the customer said they buy in 3 weeks and got "I don't have that exact detail on here so I won't guess on it".
describe('never talks like support that does not know its own shop', () => {
  const chat = (last: string, shop = 'The code ACX27 takes an extra £30 off kits, bundles and batteries at checkout') => [inMsg('how can I get a discount code'), { ...inMsg(shop), direction: 'out', author: 'agent' } as HistoryMessage, inMsg(last)];
  const run = (over: Partial<RawDecision>, history: HistoryMessage[], final = true) => {
    const d: RawDecision = { action: 'reply', parts: [], confidence: 0.9, escalate: null, flags, kb_refs: [], note: '', ...over };
    const input: DecideInput = { channel: 'tiktok', contact_name: null, subject: null, history, context_notes: [], now: NOW, mode: 'live' };
    return enforceDecision(d, { settings: DEFAULT_SETTINGS, input, tone: analyzeTone(history).profile, final, sources: `The 1500W does 28 to 34 mph\n${renderConversation(history, NOW)}` });
  };
  const WAIT = "Okay I have to wait a bit maybe like 3 weeks max until I can buy it so until then I won't use that code";
  const OLD = "I don't have that exact detail on here so I won't guess on it";
  const missing = { question: 'q', reason: 'r', category: 'unknown_fact' };

  it('one shaky sentence no longer takes the whole message with it', () => {
    const d = run({ parts: ["No worries, take your time. I can't say if the code will still be there then. Message us when you're ready"] }, chat(WAIT));
    expect(d.parts.join(' ')).toBe("No worries, take your time. Message us when you're ready");
  });
  it('asks the model for one rewrite first', () => {
    expect(run({ parts: [OLD] }, chat(WAIT), false).retry.join()).toContain('never say what you do not know');
    expect(run({ action: 'escalate', escalate: missing, parts: ['It has 46 magnets'] }, chat('how many magnets'), false).retry.length).toBeGreaterThan(0);
    expect(run({ parts: ["No worries, message us when you're ready"] }, chat(WAIT), false).retry).toEqual([]);
  });
  it('a customer who only says later gets a warm line, and nothing goes to Teach me', () => {
    for (const d of [run({ parts: [OLD] }, chat(WAIT)), run({ action: 'escalate', escalate: missing, parts: [OLD] }, chat(WAIT))]) {
      expect([d.action, d.escalate, d.parts]).toEqual(['reply', null, [NOTED_LINE]]);
    }
  });
  it('a question or a late order is never taken for "later"', () => {
    for (const t of [WAIT, "I'll measure it later", 'waiting for payday bro', 'saving up atm']) expect(onlySaysLater([inMsg(t)]), t).toBe(true);
    for (const t of ['will that code still work in 3 weeks', 'still waiting for my order 3 weeks', "it's been 2 weeks and nothing arrived", 'how long until it ships', 'I think its a cable box under the controller', 'my kit stopped working 2 weeks ago', 'can i pay later']) expect(onlySaysLater([inMsg(t)]), t).toBe(false);
  });
  it('a question gets one step forward, and the owner the second time', () => {
    const first = run({ action: 'escalate', escalate: missing, parts: [OLD] }, chat('how many magnets does it have'));
    expect(first.parts).toEqual([ASK_MORE_LINE]);
    expect(promisesFollowUp(run({ action: 'escalate', escalate: missing, parts: [OLD] }, chat('how many magnets does it have', ASK_MORE_LINE)).parts.join())).toBe(true);
  });
  it('spots the phrase in every form and leaves normal lines alone', () => {
    for (const t of [OLD, "That black box isn't something I have the detail on here", "I don't have the exact size", 'We don\u2019t have that specific detail', "so I won't guess"]) expect(soundsUnsure(t), t).toBe(true);
    for (const t of ["The steerer size isn't listed for those forks", "We don't have a shop you can visit", "You don't have to pay extra", "We don't have the 36V in stock on the site", 'The exact size is 44.5cm']) expect(soundsUnsure(t), t).toBe(false);
  });
});
