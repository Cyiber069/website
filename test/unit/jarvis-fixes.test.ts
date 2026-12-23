import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
// @ts-expect-error plain JavaScript that runs on the laptop
import { needsYes } from '../../public/jarvis/guard.mjs';
// @ts-expect-error plain JavaScript that runs on the laptop
import { memory } from '../../public/jarvis/memory.mjs';
// @ts-expect-error plain JavaScript that runs on the laptop
import { load, loops } from '../../public/jarvis/mind.mjs';
// @ts-expect-error plain JavaScript that runs on the laptop
import { profitSheet } from '../../public/jarvis/sheet.mjs';

// @ts-expect-error plain JavaScript
import { CUT, parse, pause } from '../../public/js/jarvis-words.js';

const home = () => mkdtempSync(join(tmpdir(), 'fix-'));

it('asks before a send, an upload or a delete that is written over several lines, and not for harmless looks', () => {
  const sh = (command: string) => needsYes('Bash', { command });
  expect(sh('osascript <<EOF\ntell application "Messages"\nsend "hi" to buddy "x"\nend tell\nEOF')).toMatch(/send a message/);
  expect(sh('curl https://x.com \\\n  -d @file')).toMatch(/out of the laptop/); expect(sh('find . -name x \\\n -delete')).toMatch(/delete/); expect(sh('cd x\nrm')).toMatch(/delete/);
  expect(sh('cat ~/.env')).toMatch(/logins/); expect(sh('cat .env')).toMatch(/logins/); expect(sh('open Pitch.key')).toBe(''); expect(sh('node -e "console.log(process.env.HOME)"')).toBe('');
  for (const t of ['mcp__claude_ai_Canva__get-create-design-async-job', 'mcp__claude_ai_Higgsfield__job_display', 'mcp__claude_ai_Higgsfield__moodboard_status']) expect(needsYes(t, {})).toBe('');
  for (const t of ['mcp__claude_ai_Canva__create-design', 'mcp__x__update_status', 'mcp__x__update_ticket_status']) expect(needsYes(t, {})).not.toBe('');
});

it('puts a wrong fact aside also when the right one is there already, and keeps phone numbers', () => {
  const m = memory(home());
  m.remember({ title: 'Margin', group: 'money', text: 'The margin is 70 percent', from: 'owner' }); m.remember({ title: 'Margin', group: 'money', text: 'The margin is 32 percent, not 70 percent', from: 'owner' });
  m.remember({ title: 'Margin', group: 'money', text: 'The margin is 32 percent, not 70 percent', wrong: 'margin 70 percent', from: 'owner' });
  const lines = m.find('Margin').body.split('\n'); expect(lines).toHaveLength(2); expect(lines[0]).toMatch(/^Old/); expect(lines[1]).not.toMatch(/^Old/);
  m.remember({ title: 'Lin', group: 'people', text: 'Number +86 138 1234 5678, order 6512345678901, the pin is broken' });
  for (const text of ['4242 4242 4242 4242', 'pin is 4821', 'password: hunter2']) expect(() => m.remember({ title: 'x', text })).toThrow(/never saved/);
});

it('keeps a promise until its day has come, and never loses a file that is damaged', () => {
  const h = home(), l = loops(h), far = new Date(Date.now() + 200 * 864e5).toLocaleDateString('en-CA'); l.add({ what: 'renew the insurance', check: far });
  expect(l.open()[0].until > far).toBe(true);
  const f = join(h, 'loops.json'); writeFileSync(f, '[{"what":'); expect(load(f, [])).toEqual([]); expect(existsSync(f)).toBe(false); expect(readFileSync(`${f}.broken`, 'utf8')).toBe('[{"what":');
});

it('reads the newest profit sheet', async () => {
  const seen: string[] = [], a = 'a'.repeat(24), b = 'b'.repeat(24), link = (x: string) => `https://docs.google.com/spreadsheets/d/${x}/edit`;
  const money = profitSheet(() => [{ body: `2026-01-02 (owner): ${link(a)}\nTabs: Summary, Prices`, date: '2026-01-02' }, { body: `2027-01-02 (owner): the new sheet is ${link(b)}`, date: '2027-01-02' }], async (u: string) => { seen.push(u); return new Response('"x"\n', { headers: { 'content-type': 'text/csv' } }); });
  await money('bundle'); expect(seen.length).toBe(2); expect(seen.every((u) => u.includes(b))).toBe(true);
});

it('hears a stop the way people say it, and does not wait long after a short order', () => {
  for (const t of ['stop', 'stop stop stop', 'stop it now', 'cancel that', 'never mind', 'yeah stop', 'no wait']) expect(CUT.test(t)).toBe(true);
  for (const t of ['stop the ads on tiktok', 'cancel the order', 'wait for lin to answer', 'never mind the price just send it']) expect(CUT.test(t)).toBe(false);
  expect(pause('Send that.')).toBe(1000); expect(pause('Turn it on.')).toBe(1000); expect(pause('Tell him that')).toBe(3200); expect(pause('Okay so.')).toBe(3200); expect(pause('Okay so now use the.')).toBe(3200);
});

it('opens a place only when that is all they said', () => {
  const only = (s: string) => Boolean(parse(s, 'idle').go?.only);
  for (const s of ['Open Shopify.', 'Show me my orders.', 'Open my WhatsApp', 'open order 21042']) expect(only(s)).toBe(true);
  for (const s of ['Open the email from Sam about the brackets.', 'Show me the orders from yesterday that are not shipped', "Open Sam's email", 'Show me unshipped orders']) expect(only(s)).toBe(false);
});
