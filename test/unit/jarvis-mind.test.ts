// How Jarvis thinks ahead (public/jarvis/mind.mjs), whose words may go out without asking twice (guard.mjs) and the library he comes with.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
// @ts-expect-error plain JS
import { ASKED, CORRECTION, factLine, grounded, live, loops, pulseLine, READY, retire, rules, told } from '../../public/jarvis/mind.mjs';
// @ts-expect-error plain JS
import { memory } from '../../public/jarvis/memory.mjs';
// @ts-expect-error plain JS
import { ordered } from '../../public/jarvis/guard.mjs';

it('keeps facts with a source, open loops, rules, and knows a question about how things stand', () => {
const home = mkdtempSync(join(tmpdir(), 'jarvis-mind-')), day = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');
// facts
let body = `${day(-40)} (web): Dropship products should make 70 percent margin.\n${factLine('The shop margin on bikes is 70 percent', 'chat')}\nThe warehouse is upstairs.`;
const r = retire(body, 'shop margin bikes 70'); assert.equal(r.n, 1); body = `${r.body}\n${factLine('The shop margin on bikes is 24 percent', 'owner')}`;
const f = live({ body, date: day(-3), source: 'said to Jarvis' });
assert.match(f[0].text, /24 percent/); assert.ok(!f.some((x) => /shop margin.*70/.test(x.text))); assert.match(told(f[0]), /the owner said it, today/); assert.match(told(f.find((x) => x.from === 'web')), /not about this shop, 40 days ago/);
assert.equal(retire(body, '').n, 0, 'nothing named, nothing retired');
assert.equal(live({ body: 'Old customers get 5 percent off', date: day(), source: '' }).length, 1);
// loops
const l = loops(home), a = l.add({ what: 'Supplier has not sent the brackets', next: 'Ask for a tracking number', check: day(), words: ['brackets', 'supplier li'] });
l.add({ what: 'Pay the ad bill', check: day(3) }); assert.equal(l.due().length, 1); assert.equal(l.open().length, 2);
assert.equal(l.heard('did supplier Li answer?')[0].id, a.id); assert.equal(l.heard('and the brackets?').length, 0, 'once a day'); assert.equal(loops(home).heard('nothing here').length, 0);
assert.equal(l.later(a.id).check, day(1)); assert.equal(l.later(a.id).check, day(7)); assert.equal(l.later(a.id).check, day(30)); assert.equal(l.later(a.id).check, day(30)); assert.equal(l.due().length, 0);
l.close(a.id); assert.equal(l.open().length, 1); assert.throws(() => l.close('zz')); assert.throws(() => l.add({ what: 'x', check: 'friday' }));
// rules
const g = rules(home); g.add({ rule: 'Call it ACX, never the store', never: ['the store'], instead: 'ACX' }); g.add({ rule: 'Never say as an AI', never: ['as an AI'] });
assert.equal(g.check('The store sold two bikes.'), 'ACX sold two bikes.'); assert.equal(g.check('The storeroom is full.'), 'The storeroom is full.'); assert.equal(g.check('As an AI I cannot.'), 'I cannot.'); g.add({ rule: 'Never say boss', never: ['boss'] }); assert.equal(g.check('Good evening, boss. Two orders.'), 'Good evening. Two orders.');
assert.deepEqual(live({ body: '# Steps\n1. A\n2. B\n2026-12-20 (owner): New', date: day(), source: 'x' }).map((x) => x.text), ['New', '# Steps', '1. A', '2. B']);
for (const t of ["that's wrong", 'I already told you, 24 percent', "that's not my margin", 'stop calling me boss', 'you keep saying that']) assert.ok(CORRECTION.test(t), t);
for (const t of ['what is wrong with order 1042', 'tell the customer we are sorry', 'open the store']) assert.ok(!CORRECTION.test(t), t);
// asked
for (const t of ['what is happening', "what's happening", 'whats going on', 'what is going on in the business', "how's the shop doing", 'how is business', 'how are we doing today', 'any news', 'so what did i miss', "what's happening with my shops right now", 'how are sales', 'can you check what\'s happening', 'can you tell me whats going on']) assert.ok(ASKED.test(t), t);
for (const t of ["what's happening with order 1042", 'how is the refund for jake going', "what's new in shopify for themes", 'what is up with that customer', 'how are you']) assert.ok(!ASKED.test(t), t);
const now = new Date().setHours(22, 0, 0, 0), p = { line: 'Two orders.', at: '09:10' };
assert.equal(pulseLine({ ...p, time: now - 6e5 }, now), 'Two orders.'); assert.equal(pulseLine({ ...p, time: now - 36e5 }, now), '60 minutes ago: Two orders.'); assert.equal(pulseLine({ ...p, time: now - 3 * 36e5 }, now), 'At 09:10: Two orders.'); assert.equal(pulseLine({ ...p, time: now - 9 * 36e5 }, now), '');
const which = (t) => READY.find(([re]) => re.test(t))?.[1];
for (const [t, k] of [['how much did we make today', 'sales'], ['how much have we sold so far', 'sales'], ['what are the sales today', 'sales'], ['any new orders', 'orders'], ['how many orders today', 'orders'], ["what's not shipped yet", 'orders'], ['any important emails', 'mail'], ['anything in my inbox', 'mail'], ['what should i do now', 'next'], ["what's next", 'next']]) assert.equal(which(t), k, t);
for (const t of ['how many orders did jake place', 'what are the sales tax rules', 'how much did we make on order 1042', 'what should i do about mia', 'any emails from the supplier']) assert.equal(which(t), undefined, t);
assert.ok(grounded({ words: "Our margin, is about 24" }, "no our margin is about 24 percent")); assert.ok(!grounded({ words: 'he likes red' }, 'red bikes')); assert.ok(!grounded({ text: 'The margin is 70 percent', words: 'whats our margin on the bikes' }, 'whats our margin on the bikes'));

});
it('puts a wrong fact right and never says the old one again', () => {
const m = memory(mkdtempSync(join(tmpdir(), 'jarvis-mind-'))); for (let i = 0; i < 80; i++) m.remember({ title: `Filler ${i}`, group: 'ideas', text: `Something else number ${i}`, from: 'owner' });
m.remember({ title: 'Margins', group: 'business', text: 'The shop margin on bikes is 70 percent', from: 'chat' });
m.remember({ title: 'Margins', group: 'business', text: 'The shop margin on bikes is 24 percent', from: 'owner', wrong: 'margin 70 percent' });
const r = JSON.stringify(m.recall('what is my margin on bikes')); expect(r).not.toMatch(/margin on bikes is 70/); expect(r).toMatch(/24 percent \[the owner said it, today\]/);
expect(readFileSync(m.find('Margins').file, 'utf8')).toMatch(/Old, until .*70 percent/);
});
it('sends the words the owner gave, and asks about anything else', () => {
  const said = 'say this response to Kendi, please ship the two 1500 watt kits today and send me the tracking tonight';
  expect(ordered(said, 'Candy Candi Kendi', 'Hi Candy, please ship the two 1500 watt kits today and send me the tracking tonight. Thanks!')).toBe(true);
  expect(ordered(said, 'Tom', 'Please ship the two 1500 watt kits today')).toBe(false); // somebody else
  expect(ordered(said, 'Candy Kendi', 'Please ship the 3 1500 watt kits today and send the tracking tonight')).toBe(false); // another number
  expect(ordered('what is Kendi saying', 'Candy Kendi', 'We can do 5 percent less on the next order')).toBe(false);
  expect(ordered('answer Mia for me', 'Mia', 'Your parcel left us this morning and arrives on Friday')).toBe(false); // his own words, not the owner's
  expect(ordered('tell Mia she gets a full refund of the kit today', 'Mia', 'You get a full refund of the kit today')).toBe(false); // money back is theirs to write
});

it('finds the right guide and never a copy, a test page or a standing order', async () => {
  const { library } = await import('../../public/jarvis/guides.mjs' as string), dir = mkdtempSync(join(tmpdir(), 'guides-')), long = ' About this and that.'.repeat(80);
  const put = (p: string, t: string) => { mkdirSync(join(dir, p, '..'), { recursive: true }); writeFileSync(join(dir, p), t); };
  put('a__one/skills/hooks/SKILL.md', `---\nname: viral-hooks\ndescription: >\n  How to write a hook\n  for a short video\n---\n# Hooks${long}`);
  put('a__one/copy/SKILL.md', `---\nname: viral-hooks\ndescription: >\n  How to write a hook\n  for a short video\n---\n# Hooks${long}`);
  put('a__one/CLAUDE.md', `# Hook video rules${long}`); put('a__one/tests/hook.md', `# Hook video test${long}`); put('b__two/README.md', `# Invoices${long}`);
  const hit = library(dir).find('a hook for my video');
  expect(hit).toHaveLength(1); expect(hit[0].about).toBe('How to write a hook for a short video');
});

it('sends only a real order, never a question, a draft, a "do not" or something turned round', () => {
  const t = 'The battery ships Monday';
  for (const said of ['Tell Peter the battery ships Monday', 'Hey Jarvis, tell Peter that the battery ships Monday', 'Can you message Peter, the battery ships Monday', 'Say to Peter the battery ships Monday']) expect(ordered(said, 'Peter Hill', t), said).toBe(true);
  for (const said of ['What should I tell Peter about the battery that ships Monday?', "Don't tell Peter that the battery ships Monday", 'Write a message to Peter that the battery ships Monday but do not send it yet', 'Did you tell Peter the battery ships Monday', 'Tell Anna the battery ships Monday']) expect(ordered(said, 'Peter Hill', t), said).toBe(false);
  expect(ordered('Tell Peter the battery ships Monday', 'Peter Hill', 'The battery will not ship Monday')).toBe(false);
  expect(ordered('Tell Peter the battery ships Monday', 'Peter Hill', 'The battery ships Monday, free')).toBe(false);
});

it('takes family out and leaves the business alone', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fam-')), m = memory(dir, () => 'Robin');
  for (const ok of ["Our Mother's Day sale starts in March", 'We sell our kids bikes in two sizes', 'Lena works at our parent company']) expect(m.barred(ok), ok).toBe(false);
  for (const no of ['My mom is called Ann', "Robin's brother helps"]) expect(m.barred(no), no).toBe(true);
});

it('brings new daily jobs to a list the owner changed, and leaves out what he removed', async () => {
  const { jobs } = await import('../../public/jarvis/mind.mjs'), daily = [{ name: 'librarian', task: 'S' }, { name: 'morning', task: "Get the owner's day ready. NEW" }, { name: 'money', task: 'm' }];
  const own = [{ name: 'morning', at: '09:00', task: "Get the owner's day ready. OLD" }, { name: 'mine', task: 'x' }];
  expect(jobs(null, daily)).toBe(daily);
  expect(jobs(own, daily).map((r: any) => `${r.name} ${r.at ?? ''} ${r.task.slice(-3)}`)).toEqual(['morning 09:00 NEW', 'mine  x', 'money  m']);
  expect(jobs(own, daily, ['librarian', 'morning', 'money']).map((r: any) => r.name)).toEqual(['morning', 'mine']);
});
