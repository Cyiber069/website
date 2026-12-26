import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript without types
import { beat, captions, fit, page, productOf, timing } from '../../public/jarvis/studio.mjs';
// @ts-expect-error plain JavaScript without types
import { needsYes } from '../../public/jarvis/guard.mjs';

const shop = [
  { title: 'ACX 3000w kit', variants: [{ price: '380.00' }], images: [{ src: 'https://x/kit.jpg' }] },
  { title: 'ACX 3000w bundle', variants: [{ price: '809.00' }, { price: '689.00' }], images: [{ src: 'https://x/b.jpg' }] },
  { title: 'ACX Front Number Plate', variants: [{ price: '39.99' }], images: [] },
];
describe('the video studio of Jarvis', () => {
  it('takes the price from the shop and never guesses a product', () => {
    expect(productOf('3000w bundle', shop)).toEqual({ title: 'ACX 3000w bundle', pictures: ['https://x/b.jpg'], price: 'From £689' });
    expect(productOf('ACX 3000w kit', shop).price).toBe('£380');
    expect(productOf('number plate', shop).price).toBe('£39.99');
    expect(() => productOf('9000w bundle', shop)).toThrow(/ACX 3000w bundle/);
  });
  it('gives every scene time for its voice and cuts on the beat', () => {
    const t = timing([{ words: 'Your bike is slow', voice: 4.1 }, { words: 'Hi' }, { clip: 'a.mp4', seconds: 7.2 }]);
    expect(t).toEqual([{ start: 0, length: 4.5 }, { start: 4.5, length: 1.5 }, { start: 6, length: 7.5 }]);
  });
  it('shows every spoken word once, in short pieces, for exactly as long as it takes', () => {
    const c = captions('Three thousand watts. Motor, battery and controller in one box.', 2, 5);
    expect(c.map((x: { text: string }) => x.text).join(' ')).toBe('Three thousand watts. Motor, battery and controller in one box.');
    expect(c.every((x: { text: string }) => x.text.length <= 21)).toBe(true); expect(c[0].start).toBe(2); expect(c.at(-1).start + c.at(-1).length).toBeCloseTo(7);
  });
  it('makes long words smaller until they fit', () => { expect(fit('Slow', 860, 900)).toBe(190); expect('Extraordinary'.length * fit('Extraordinary', 860, 900) * 0.8).toBeLessThanOrEqual(860); });
  it('makes a beat of the right length that is not silent and does not clip', () => { const b = beat(2); expect(b.length).toBe(44 + 2 * 44_100 * 2); let top = 0; for (let i = 44; i < b.length; i += 2) top = Math.max(top, Math.abs(b.readInt16LE(i))); expect(top).toBeGreaterThan(8000); expect(top).toBeLessThan(32_700); });
  it('treats words as words, never as page code', () => {
    const p = page({ scenes: [{ words: '<script>alert(1)</script> *win*', small: '"><img src=x onerror=1>', say: 'a </script> b', voice: 1, voiceFile: 'v0.wav' }], accent: 'red;}</style>', music: 'beat.wav', volume: 0.2 });
    expect(p).not.toMatch(/<script>alert|<img src=x|red;/); expect(p.match(/<\/script>/g)).toHaveLength(2); expect(p).toContain('<b class="mark">win</b>');
  });
  it('is made without a yes, while paid clips still ask', () => { expect(needsYes('mcp__jarvis__make_video', {})).toBe(''); expect(needsYes('mcp__claude_ai_Higgsfield__generate_video', {})).not.toBe(''); });
});
