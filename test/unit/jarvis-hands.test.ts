// The hands of Jarvis with a stand in for the Mac program: numbers belong to their reading, and last steps are asked.
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, expect, it } from 'vitest';

const dir = mkdtempSync(join(tmpdir(), 'hands-')), state = join(dir, 'state.json'), log = join(dir, 'log');
let F: any, L: any; const asked: string[] = [], keys: string[] = [];
const may = async (n: string) => { asked.push(n); return false; };
const touch = async (t: { act: string; text: string }) => { keys.push(`${t.act} ${t.text}`); };
const screen = (id: string, app: string, names: [string, string, string?][]) => writeFileSync(state, JSON.stringify({ snapshot_id: id, app, complete: true, tree: { role: 'window', name: app, children: names.map(([role, name, value], i) => ({ role, name, value, ref_id: `@${id}:e${i + 1}` })) } }));
beforeAll(async () => {
  const exe = join(dir, 'program');
  writeFileSync(exe, `#!${process.execPath}\nconst fs = require('fs'), a = process.argv.slice(2);\nif (a.includes('snapshot')) console.log(JSON.stringify({ ok: true, data: JSON.parse(fs.readFileSync(${JSON.stringify(state)})) }));\nelse { fs.appendFileSync(${JSON.stringify(log)}, a.at(-1) + '\\n'); console.log(JSON.stringify({ ok: true, data: { results: [{ ok: true }] } })); }\n`); chmodSync(exe, 0o755); writeFileSync(log, '');
  process.env.JARVIS_HANDS = exe; process.env.JARVIS_HOME = dir;
  F = await import('../../public/jarvis/fingers.mjs' as string); L = await import('../../public/jarvis/lane.mjs' as string);
});

it('a new reading never moves the numbers of an old one', async () => {
  const h = F.hands();
  screen('A', 'Finder', [['button', 'Close'], ['button', 'Next page']]); const one = await h.read('Finder');
  screen('B', 'Finder', [['button', 'Next page'], ['button', 'Leave without saving']]); await h.read('Finder');
  await h.act([{ do: 'click', n: 2 }], { reading: one.nr, may });
  expect(readFileSync(log, 'utf8')).toContain('@A:e2'); expect(asked).toEqual([]);
  await expect(h.act([{ do: 'click', n: 2 }], { reading: 99, may })).rejects.toThrow('gone');
});

it('asks before a last step and only then', () => {
  const ask = (name: string, app = 'Google Chrome', role = 'button') => F.lastStep([{ do: 'click', n: 1 }], new Map([[1, `${role} ${name}`.trim()]]), app);
  for (const n of ['Send', 'Reply all', 'Mark as fulfilled', 'Capture payment', 'Move to Trash', 'Accept', 'Launch campaign', 'Create shipping label', 'Place your order', 'Leave without saving', '']) expect(ask(n), n).toBeTruthy();
  for (const n of ['Orders', 'Purchase orders', 'Post office', 'Next page', 'Insights', 'Order 1023']) expect(ask(n), n).toBe('');
  const steps = (s: object[], names: [number, string][] = []) => F.lastStep(s, new Map(names), 'Google Chrome');
  expect(steps([{ do: 'key', text: 'cmd+l' }, { do: 'type', text: 'example.com' }, { do: 'key', text: 'return' }])).toBe('');
  expect(steps([{ do: 'fill', n: 1, text: 'a.com' }, { do: 'key', text: 'enter' }], [[1, 'textfield Address and search bar']])).toBe('');
  expect(steps([{ do: 'fill', n: 1, text: 'a@b.c' }, { do: 'key', text: 'enter' }], [[1, 'textfield Email address']])).toBe('enter');
  for (const k of ['enter', 'ctrl+return', 'cmd+shift+d']) expect(steps([{ do: 'key', text: k }]), k).toBeTruthy();
  expect(steps([{ do: 'type', n: 1, text: 'hi\n' }], [[1, 'textfield Message']])).toBe('enter');
});

it('types for real in a web page and says when the text did not land', async () => {
  const h = F.hands({ touch }); screen('C', 'Safari', [['textfield', 'Name', '']]); const r = await h.read('Safari');
  const out = await h.act([{ do: 'fill', n: 1, text: 'Sam' }], { reading: r.nr, may });
  expect(keys.at(-1)).toBe('type Sam'); expect(out).toContain('is not in "textfield Name"');
  screen('D', 'Safari', [['textfield', 'Name', 'Sam']]); expect(await h.act([{ do: 'fill', n: 1, text: 'Sam' }], { reading: r.nr, may })).toMatch(/^Done\. Now/);
});

it('never reads password managers and banks', async () => { await expect(F.hands().read('1Password')).rejects.toThrow('private'); });

it('short orders need no AI', () => {
  expect(L.lane('Click on the save button please')).toEqual({ do: 'click', name: 'save' }); expect(L.lane('scroll down a bit')).toEqual({ do: 'scroll', text: 'down' });
  expect(L.lane('click the first one and send it')).toBeNull(); expect(L.lane('save that')).toBeNull(); expect(L.lane('copy that')).toEqual({ do: 'key', text: 'cmd+c' });
});

it('knows what is connected, and where one press connects the rest', async () => {
  const { APPS, appCalled, linkOf, stateOf } = await import('../../public/jarvis/apps.mjs');
  const now = [{ name: 'Shopify', ok: true }, { name: 'meta ads', ok: false }, { name: 'Higgsfield AI', ok: true }], at = (n: string) => stateOf(appCalled(n), now);
  expect([at('shopify'), at('Meta Ads'), at('higgsfield'), at('google calendar'), at('instagram')]).toEqual(['on', 'out', 'on', 'off', 'browser']);
  for (const a of APPS) expect(new URL(linkOf(a)).protocol).toBe('https:');
  expect(linkOf(appCalled('wise'))).toContain('connectorUrl=https%3A%2F%2Fmcp.wise.com%2Fmcp'); expect(appCalled('')).toBeNull();
});

it('asks before a call, a shortcut, the printer and a bin in the terminal, and not for harmless reads', async () => {
  const { needsYes } = await import('../../public/jarvis/guard.mjs'), sh = (command: string) => needsYes('Bash', { command });
  for (const c of [`osascript -e 'tell application "Reminders" to delete reminder 1'`, 'open "tel:+441234567"', 'shortcuts run "Lights"', 'lp -o media=A4 a.pdf']) expect(sh(c), c).not.toBe('');
  for (const c of ['shortcuts list', 'lpstat -d', 'open "https://hotel.com/a"', 'open -R /tmp/a.pdf']) expect(sh(c), c).toBe('');
  expect(needsYes('mcp__claude_ai_Wise__wise_list_profiles')).toBe(''); expect(needsYes('mcp__claude_ai_Wise__wise_create_quote')).not.toBe(''); expect(needsYes('mcp__claude_ai_Slack__slack_send_message')).not.toBe('');
  expect(needsYes('mcp__jarvis__mac', { do: 'selected' })).toBe(''); expect(needsYes('mcp__jarvis__mac', { do: 'to_phone', what: '~/.ssh/id_rsa' })).not.toBe(''); expect(needsYes('mcp__jarvis__mac', { do: 'shortcut', what: 'Lights' })).not.toBe('');
});

it('closes the back doors in the terminal, and does not ask for music, prices or waiting', async () => {
  const { needsYes } = await import('../../public/jarvis/guard.mjs'), sh = (command: string) => needsYes('Bash', { command });
  for (const c of [`osascript -e 'tell application "System Events" to keystroke return'`, `osascript -e 'tell application "System Events" to key code 36'`, 'open "shortcuts://run-shortcut?name=x"', 'curl -XPOST https://x', 'curl --json @f https://x', 'wget --post-file=f https://x', 'mv a ~/.Trash/']) expect(sh(c), c).not.toBe('');
  for (const c of [`osascript -e 'set volume 3'`, `osascript -e 'tell application "System Events" to keystroke "t" using command down'`, 'curl -fsSL https://x -o a', 'mv a b', 'wget https://x']) expect(sh(c), c).toBe('');
  for (const t of ['Spotify__pause_playback', 'Spotify__set_volume', 'Higgsfield__estimate_video_cost', 'Higgsfield__jobs_wait']) expect(needsYes(`mcp__claude_ai_${t}`), t).toBe('');
  for (const t of ['Higgsfield__generate_video', 'Higgsfield__meta_ads_write', 'Higgsfield__tiktok_prepare_publish', 'AdWhispr_Ads__pause_campaign']) expect(needsYes(`mcp__claude_ai_${t}`), t).not.toBe('');
});
